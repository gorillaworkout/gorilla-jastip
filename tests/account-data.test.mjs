import test from "node:test"
import assert from "node:assert/strict"
import { loadTs } from "./load-ts.mjs"

const day = (iso) => ({ toDate: () => new Date(`${iso}T00:00:00Z`) })
const jastip = await loadTs("lib/jastip-data.ts", { ...await loadTs("lib/trip-money.ts") })
const labels = await loadTs("lib/expense-category.ts")
const shared = await loadTs("components/uangkuh/shared.ts")

const setup = async (store = {}) => {
  const deleted = []
  const list = (name) => ({ docs: Object.entries(store[name] ?? {}).map(([id, data]) => ({ id, ref: `${name}/${id}`, data: () => data })) })
  const fakes = {
    ...jastip, ...labels, ...shared, db: {},
    collection: (_db, ...path) => path.join("/"), doc: (_db, ...path) => path.join("/"), workspaceCollection: (name) => `workspaces/ana/${name}`,
    query: (name) => name, where: () => null, getDocsFromServer: async (name) => list(name), getDocs: async (name) => list(name),
    deleteAll: async (refs) => { deleted.push(...refs) }, deleteDoc: async (ref) => { deleted.push(ref) }, deleteOrderForm: async (id) => { deleted.push(`orderForms/${id}`) },
  }
  return { account: await loadTs("lib/account-data.ts", fakes), deleted }
}

test("the Excel file has every record with trip names and readable labels", async () => {
  const { account } = await setup({
    "workspaces/ana/periods": { t: { name: "Tokyo", startDate: day("2026-01-01"), endDate: day("2026-01-05") } },
    "workspaces/ana/periodItems": { a: { periodId: "t", customerName: "Dewi", itemName: "=1+1", itemPrice: 100, exchangeRate: 110, costInIDR: 11000, sellingPrice: 15000 } },
    "workspaces/ana/payments": { p: { periodId: "gone", customerName: "Dewi", amount: 5000, date: "2026-01-02" } },
    "workspaces/ana/expenses": { e: { periodId: "t", date: day("2026-01-03"), itemName: "Train", expensePrice: 10, exchangeRate: 110, totalInIDR: 1100, category: "Makan" } },
    "workspaces/ana/incomes": { i: { periodId: "t", date: day("2026-01-03"), customerName: "Ana", incomeAmount: 700 } },
    "workspaces/ana/customers": { c: { name: "Dewi", phone: "0812" } },
    "financeUsers/ana/transactions": { m: { kind: "expense", amount: 25000, date: "2026-01-04", category: "Makan", note: "kopi", wallet: "Tunai" } },
    "financeUsers/ana/debts": { d: { person: "Budi", direction: "lent", amount: 50000, paid: 20000, date: "2026-01-01" } },
    "financeUsers/ana/wallets": { w: { name: "Tunai", base: 1000, since: "2026-01-01" } },
  })
  const sheets = account.exportSheets(await account.loadAccount("ana"))
  const rows = Object.fromEntries(sheets.map((s) => [s.sheet, s.data.map((row) => row.map((cell) => cell?.value ?? cell))]))
  const read = (sheet, header) => rows[sheet][1][rows[sheet][0].indexOf(header)]
  assert.deepEqual(Object.keys(rows), ["Trips", "Products", "Payments", "Trip expenses", "Old income", "Customers", "Uangkuh", "Wallets", "Debts"])
  assert.deepEqual([read("Debts", "Type"), read("Debts", "Paid back (Rp)"), read("Wallets", "Wallet")], ["They owe me", 20000, "Cash"])
  assert.deepEqual([read("Products", "Trip"), read("Products", "Product"), read("Products", "Profit (Rp)")], ["Tokyo", "=1+1", 4000])
  assert.equal(read("Payments", "Trip"), "Deleted trip")
  assert.deepEqual([read("Trip expenses", "Category"), read("Uangkuh", "Category"), read("Uangkuh", "Wallet")], ["Food", "Food", "Cash"])
  assert.equal(read("Old income", "Amount (Rp)"), 700)
})

test("sheets without records are left out, but the file is never empty", async () => {
  const { account } = await setup()
  assert.deepEqual(account.exportSheets(await account.loadAccount("ana")).map((s) => s.sheet), ["Trips"])
})

test("deleting an account removes every record and the profile last", async () => {
  const names = ["periods", "periodItems", "expenses", "incomes", "payments", "customers", "itemPhotos", "settings"].map((n) => `workspaces/ana/${n}`)
  const finance = ["transactions", "categories", "budgets", "wallets", "recurring", "goals", "debts", "jastip"].map((n) => `financeUsers/ana/${n}`)
  const { account, deleted } = await setup(Object.fromEntries([...names, ...finance, "orderForms"].map((n) => [n, { x: {} }])))
  await account.deleteAccountData("ana")
  for (const name of [...names, ...finance, "orderForms"]) assert.ok(deleted.includes(`${name}/x`), name)
  assert.equal(deleted.at(-1), "users/ana")
  assert.ok(deleted.includes("financeUsers/ana"))
})
