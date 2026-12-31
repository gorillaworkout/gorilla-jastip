import test from "node:test"
import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import ts from "typescript"

// Modulnya TypeScript murni, jadi cukup diterjemahkan di memori untuk diuji
const load = async (name, replaceImport = (code) => code) => {
  const code = await readFile(new URL(`../components/uangkuh/${name}.ts`, import.meta.url), "utf8")
  const { outputText } = ts.transpileModule(code, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } })
  return `data:text/javascript;base64,${Buffer.from(replaceImport(outputText)).toString("base64")}`
}
const shared = await load("shared")
const { budgetStatus, dueDate, dueRecurring, firstRecurringMonth, goalForecast, walletNet } = await import(await load("plans", (code) => code.replace('"./shared"', JSON.stringify(shared))))

const tx = (over) => ({ id: "x", kind: "expense", amount: 100, date: "2026-12-10", category: "Makan", note: "", wallet: "", walletTo: "", ...over })

test("wallet balance follows income, expense, and both sides of a transfer from its start date", () => {
  const items = [
    tx({ wallet: "BCA", amount: 50 }),
    tx({ wallet: "BCA", kind: "income", amount: 500 }),
    tx({ wallet: "BCA", walletTo: "Tunai", kind: "transfer", amount: 200 }),
    tx({ walletTo: "BCA", kind: "transfer", amount: 30 }),
    tx({ wallet: "BCA", amount: 999, date: "2026-12-09" }),
    tx({ wallet: "BCA", amount: 999, date: "2026-12-12" }),
  ]
  assert.equal(walletNet("BCA", items, "2026-12-10", "2026-12-11"), 280)
  assert.equal(walletNet("Tunai", items, "2026-12-10", "2026-12-11"), 200)
})

test("budget status reports level and the daily allowance only for the current month", () => {
  assert.deepEqual(budgetStatus(500, 1000, "2026-12", "2026-12-22"), { left: 500, level: "ok", ratio: 0.5, perDay: 50 })
  assert.equal(budgetStatus(800, 1000, "2026-12", "2026-12-22").level, "near")
  assert.equal(budgetStatus(1000, 1000, "2026-12", "2026-12-22").perDay, null)
  assert.equal(budgetStatus(1001, 1000, "2026-12", "2026-12-22").level, "over")
  assert.equal(budgetStatus(500, 1000, "2026-12", "2026-12-31").perDay, null)
  assert.equal(budgetStatus(500, 1000, "2026-11", "2026-12-22").perDay, null)
})

test("recurring items fall due once per month and stop after being recorded or skipped", () => {
  const item = { id: "r1", kind: "expense", amount: 1, category: "Tagihan", note: "", wallet: "", walletTo: "", day: 31, start: "2026-01" }
  assert.equal(dueDate("2026-02", 31), "2026-02-28")
  assert.deepEqual(dueRecurring([item], [], "2026-03-30").map((d) => d.date), ["2026-01-31", "2026-02-28"])
  assert.deepEqual(dueRecurring([{ ...item, skipped: ["2026-01"] }], [tx({ recurringId: "r1", recurringMonth: "2026-02" })], "2026-03-31").map((d) => d.month), ["2026-03"])
  assert.equal(firstRecurringMonth(5, "2026-12-31"), "2027-01")
  assert.equal(firstRecurringMonth(31, "2026-12-31"), "2026-12")
})

test("goal forecast gives the monthly need and an estimate from recent deposits", () => {
  const goal = { id: "g", name: "Trip", target: 1000, saved: 400, deadline: "2027-02" }
  const deposits = [tx({ goalId: "g", amount: 100, date: "2026-11-02" }), tx({ goalId: "g", amount: 300, date: "2026-12-02" }), tx({ goalId: "other", amount: 999 })]
  assert.deepEqual(goalForecast(goal, deposits, "2026-12-31"), { remaining: 600, needed: 200, pace: 200, eta: "2027-03" })
  assert.deepEqual(goalForecast({ ...goal, saved: 1000 }, [], "2026-12-31"), { remaining: 0, needed: null, pace: 0, eta: null })
})
