import type { Transaction } from "./shared"

export function yearReport(transactions: Pick<Transaction, "kind" | "amount" | "date" | "category">[], year: string) {
  const months = Array.from({ length: 12 }, (_, i) => ({ key: `${year}-${String(i + 1).padStart(2, "0")}`, income: 0, expense: 0 }))
  const byCategory = new Map<string, number>()
  for (const t of transactions) {
    if (!t.date.startsWith(year) || t.kind === "transfer") continue
    const month = months[Number(t.date.slice(5, 7)) - 1]
    if (!month) continue
    month[t.kind] += t.amount
    if (t.kind === "expense") byCategory.set(t.category, (byCategory.get(t.category) ?? 0) + t.amount)
  }
  const income = months.reduce((sum, m) => sum + m.income, 0)
  const expense = months.reduce((sum, m) => sum + m.expense, 0)
  const spendingMonths = months.filter((m) => m.expense > 0).length
  return {
    months,
    income,
    expense,
    categories: [...byCategory].sort((a, b) => b[1] - a[1]),
    monthlyExpense: spendingMonths ? Math.round(expense / spendingMonths) : 0,
  }
}
