import { collection, deleteDoc, doc, getDocsFromServer, query, where } from "firebase/firestore"
import { categoryLabel, walletName } from "@/components/uangkuh/shared"
import { expenseCategoryLabel } from "./expense-category"
import { db } from "./firebase"
import { deleteAll, deleteOrderForm, toCustomer, toExpense, toPayment, toProduct, toTrip } from "./jastip-data"
import { workspaceCollection, type WorkspaceCollection } from "./workspace"

type Raw = Record<string, any>
type Row = { id: string; data: Raw }

const WORKSPACE: WorkspaceCollection[] = ["periods", "periodItems", "expenses", "incomes", "payments", "customers", "itemPhotos", "settings"]
const FINANCE = ["transactions", "categories", "budgets", "wallets", "recurring", "goals", "debts", "jastip"]

// Selalu dari server: cache di HP bisa belum lengkap
const rows = async (source: Parameters<typeof getDocsFromServer>[0]): Promise<Row[]> =>
  (await getDocsFromServer(source)).docs.map((item) => ({ id: item.id, data: item.data() as Raw }))

export async function loadAccount(uid: string) {
  const [trips, products, payments, expenses, incomes, customers, transactions, categories, budgets, wallets, recurring, goals, debts] = await Promise.all([
    ...(["periods", "periodItems", "payments", "expenses", "incomes", "customers"] as const).map((name) => rows(workspaceCollection(name))),
    ...["transactions", "categories", "budgets", "wallets", "recurring", "goals", "debts"].map((name) => rows(collection(db!, "financeUsers", uid, name))),
  ])
  return {
    trips: trips.map(({ id, data }) => toTrip(id, data)),
    products: products.map(({ id, data }) => toProduct(id, data)),
    payments: payments.map(({ id, data }) => toPayment(id, data)),
    expenses: expenses.map(({ id, data }) => toExpense(id, data)),
    incomes,
    customers: customers.map(({ id, data }) => toCustomer(id, data)),
    transactions: transactions.map(({ data }) => data),
    plans: { categories, budgets, wallets, recurring, goals, debts },
  }
}

export type Account = Awaited<ReturnType<typeof loadAccount>>
type Value = string | number | undefined

const text = (value: unknown) => (value === undefined || value === null ? "" : String(value))

const kindName = (kind: unknown) => ({ expense: "Out", income: "In", transfer: "Transfer" })[kind as string] ?? text(kind)

export function exportSheets(account: Account) {
  const names = new Map(account.trips.map((trip) => [trip.id, trip.name]))
  const tripName = (id: string) => names.get(id) ?? "Deleted trip"
  const currency = new Map(account.trips.map((trip) => [trip.id, trip.currency]))
  const sheet = (name: string, headers: [string, number][], data: Value[][]) => ({
    sheet: name,
    data: [headers.map(([value]) => ({ value, fontWeight: "bold" as const })), ...data],
    columns: headers.map(([, width]) => ({ width })),
    stickyRowsCount: 1,
  })

  const sheets = [
    sheet("Trips", [["Trip", 28], ["First day", 12], ["Last day", 12], ["Currency", 10], ["Usual rate", 12]],
      account.trips.map((t) => [t.name, t.startDate, t.endDate, t.currency, t.usualRate])),
    sheet("Products", [["Trip", 24], ["Customer", 22], ["Product", 34], ["Shop price", 12], ["Currency", 10], ["Rate", 10], ["Shipping, tax (Rp)", 18], ["Cost (Rp)", 14], ["Selling price (Rp)", 18], ["Profit (Rp)", 14], ["Bought", 9], ["Marked paid", 12], ["Shop", 18], ["Note", 30]],
      account.products.map((p) => [tripName(p.tripId), p.customerName, p.itemName, p.itemPrice, currency.get(p.tripId) ?? "", p.exchangeRate, p.extraCost, p.costInIDR, p.sellingPrice, p.sellingPrice - p.costInIDR, p.isBought ? "Yes" : "No", p.isPaymentReceived ? "Yes" : "No", p.shop, p.notes])),
    sheet("Payments", [["Trip", 24], ["Customer", 22], ["Date", 12], ["Amount (Rp)", 14], ["Note", 30]],
      account.payments.map((p) => [tripName(p.tripId), p.customerName, p.date, p.amount, p.note])),
    sheet("Trip expenses", [["Trip", 24], ["Date", 12], ["Paid for", 30], ["Category", 14], ["Amount", 12], ["Rate", 10], ["Total (Rp)", 14], ["Note", 30]],
      account.expenses.map((e) => [tripName(e.tripId), e.date, e.itemName, expenseCategoryLabel(e.category), e.expensePrice, e.exchangeRate, e.totalInIDR, e.notes])),
    sheet("Old income", [["Trip", 24], ["Date", 12], ["Customer", 24], ["Amount (Rp)", 14], ["Note", 30]],
      account.incomes.map(({ data }) => [tripName(text(data.periodId)), data.date?.toDate?.().toISOString().slice(0, 10) ?? "", text(data.customerName), Number(data.incomeAmount) || 0, text(data.notes)])),
    sheet("Customers", [["Customer", 24], ["WhatsApp number", 20]], account.customers.map((c) => [c.name, c.phone])),
    sheet("Uangkuh", [["Date", 12], ["Type", 10], ["Amount (Rp)", 14], ["Category", 18], ["Note", 34], ["Wallet", 12], ["To wallet", 12]],
      [...account.transactions].sort((a, b) => text(a.date).localeCompare(text(b.date))).map((t) => [text(t.date), kindName(t.kind), Number(t.amount) || 0, categoryLabel(text(t.category)), text(t.note), walletName(text(t.wallet)), walletName(text(t.walletTo))])),
    sheet("Budgets", [["Category", 20], ["Limit per month (Rp)", 20]], account.plans.budgets.map(({ data }) => [categoryLabel(text(data.category)), Number(data.amount) || 0])),
    sheet("Wallets", [["Wallet", 16], ["Balance at start (Rp)", 20], ["Start date", 12]], account.plans.wallets.map(({ data }) => [walletName(text(data.name)), Number(data.base) || 0, text(data.since)])),
    sheet("Recurring", [["Name", 30], ["Type", 10], ["Amount (Rp)", 14], ["Category", 18], ["Day of month", 14], ["Starts", 12], ["Wallet", 12], ["To wallet", 12]],
      account.plans.recurring.map(({ data }) => [text(data.note), kindName(data.kind), Number(data.amount) || 0, categoryLabel(text(data.category)), Number(data.day) || "", text(data.start), walletName(text(data.wallet)), walletName(text(data.walletTo))])),
    sheet("Savings goals", [["Goal", 28], ["Target (Rp)", 14], ["Saved (Rp)", 14], ["Deadline", 12]], account.plans.goals.map(({ data }) => [text(data.name), Number(data.target) || 0, Number(data.saved) || 0, text(data.deadline)])),
    sheet("Debts", [["Person", 24], ["Type", 14], ["Amount (Rp)", 14], ["Paid back (Rp)", 14], ["Date", 12], ["Due", 12], ["Note", 30]],
      account.plans.debts.map(({ data }) => [text(data.person), data.direction === "lent" ? "They owe me" : "I owe them", Number(data.amount) || 0, Number(data.paid) || 0, text(data.date), text(data.due), text(data.note)])),
    sheet("Categories", [["Category", 24], ["Group", 18]], account.plans.categories.map(({ data }) => [categoryLabel(text(data.name)), categoryLabel(text(data.group))])),
  ]
  return sheets.filter((item, index) => index === 0 || item.data.length > 1)
}

export async function deleteAccountData(uid: string): Promise<void> {
  const forms = await getDocsFromServer(query(collection(db!, "orderForms"), where("ownerId", "==", uid)))
  for (const form of forms.docs) await deleteOrderForm(form.id)
  for (const name of WORKSPACE) await deleteAll((await getDocsFromServer(workspaceCollection(name))).docs.map((item) => item.ref))
  for (const name of FINANCE) await deleteAll((await getDocsFromServer(collection(db!, "financeUsers", uid, name))).docs.map((item) => item.ref))
  await deleteDoc(doc(db!, "financeUsers", uid))
  // Profil paling akhir, supaya penghapusan yang terputus masih bisa diulang dari Settings
  await deleteDoc(doc(db!, "users", uid))
}
