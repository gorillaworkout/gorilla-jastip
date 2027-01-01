import { customerKey, type Product } from "./trip-money"

export type Range = "all" | "last30"

const DAY = 24 * 60 * 60 * 1000
const round = (value: number) => Number(value.toFixed(1))
const monthKey = (date: Date) => date.getFullYear() * 12 + date.getMonth()

export function analyze(products: Product[], range: Range, now: Date) {
  // Produk tanpa harga jual belum terjual, jadi belum punya untung atau rugi
  const sold = products.filter((p) => p.sellingPrice > 0).map((p) => ({ ...p, profit: p.sellingPrice - p.costInIDR }))
  const totals = (list: typeof sold) => list.reduce((sum, p) => ({ revenue: sum.revenue + p.sellingPrice, profit: sum.profit + p.profit }), { revenue: 0, profit: 0 })
  const between = (from: number, to: number) => totals(sold.filter((p) => {
    const age = now.getTime() - p.createdAt.getTime()
    return age >= from * DAY && age < to * DAY
  }))
  const growth = (current: number, before: number) => (before > 0 ? round(((current - before) / before) * 100) : 0)
  const recent = between(-1, 30)
  const previous = between(30, 60)

  const shown = range === "last30" ? sold.filter((p) => now.getTime() - p.createdAt.getTime() < 30 * DAY) : sold
  const total = totals(shown)

  const monthlyData = Array.from({ length: 6 }, (_, i) => {
    const month = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1)
    const items = shown.filter((p) => monthKey(p.createdAt) === monthKey(month))
    return { month: month.toLocaleString("en-GB", { month: "short" }), ...totals(items), products: items.length }
  })

  const customers = new Map<string, { name: string; revenue: number; profit: number }>()
  for (const p of shown) {
    const key = customerKey(p.customerName)
    const customer = customers.get(key) ?? { name: p.customerName.trim(), revenue: 0, profit: 0 }
    customer.revenue += p.sellingPrice
    customer.profit += p.profit
    customers.set(key, customer)
  }
  const ranked = [...customers.values()].sort((a, b) => b.revenue - a.revenue)
  if (ranked.length > 5) {
    const others = ranked.splice(4)
    ranked.push({ name: "Other", revenue: others.reduce((sum, c) => sum + c.revenue, 0), profit: others.reduce((sum, c) => sum + c.profit, 0) })
  }

  return {
    totalRevenue: total.revenue,
    totalProfit: total.profit,
    totalProducts: shown.length,
    averageMargin: total.revenue > 0 ? round((total.profit / total.revenue) * 100) : 0,
    revenueGrowth: growth(recent.revenue, previous.revenue),
    profitGrowth: growth(recent.profit, previous.profit),
    monthlyData,
    categoryData: ranked.map(({ name, revenue, profit }) => ({ name, value: (revenue / total.revenue) * 100, profit })),
    topProducts: [...shown].sort((a, b) => b.profit - a.profit).slice(0, 5)
      .map((p) => ({ name: p.itemName, profit: p.profit, margin: round((p.profit / p.sellingPrice) * 100), category: p.customerName })),
  }
}
