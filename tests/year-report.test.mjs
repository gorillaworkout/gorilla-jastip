import test from "node:test"
import assert from "node:assert/strict"
import { loadTs } from "./load-ts.mjs"

const t = (kind, amount, date, category = "Makan") => ({ kind, amount, date, category })

test("the year adds up by month and category, without transfers", async () => {
  const { yearReport } = await loadTs("components/uangkuh/year-report.ts")
  const r = yearReport([t("expense", 100, "2026-01-31"), t("expense", 50, "2026-12-31", "Belanja"), t("income", 400, "2026-12-01"), t("transfer", 999, "2026-12-02"), t("expense", 7, "2025-12-31")], "2026")
  assert.deepEqual([r.income, r.expense, r.months.length], [400, 150, 12])
  assert.deepEqual([r.months[0], r.months[11]], [{ key: "2026-01", income: 0, expense: 100 }, { key: "2026-12", income: 400, expense: 50 }])
  assert.deepEqual(r.categories, [["Makan", 100], ["Belanja", 50]])
  assert.equal(r.monthlyExpense, 75)
})

test("the average counts only months that have spending so far", async () => {
  const { yearReport } = await loadTs("components/uangkuh/year-report.ts")
  assert.equal(yearReport([], "2026").monthlyExpense, 0)
})
