import test from "node:test"
import assert from "node:assert/strict"
import { loadTs } from "./load-ts.mjs"

const now = new Date("2027-01-15T10:00:00")
const daysAgo = (days) => new Date(now.getTime() - days * 86400000)
const sale = (customerName, costInIDR, sellingPrice, createdAt, extra = {}) => ({ customerName, itemName: `${customerName} item`, costInIDR, sellingPrice, createdAt, tripId: "t", ...extra })

test("analytics totals, growth and months come from the products", async () => {
  const { analyze } = await loadTs("lib/analytics.ts", { customerKey: (name) => name.trim().toLowerCase() })
  const result = analyze([sale("Ana", 60, 100, daysAgo(5)), sale("Budi", 30, 50, daysAgo(40)), sale("Ana", 10, 20, daysAgo(400))], "all", now)
  assert.deepEqual([result.totalRevenue, result.totalProfit, result.totalProducts, result.averageMargin], [170, 70, 3, 41.2])
  assert.deepEqual([result.revenueGrowth, result.profitGrowth], [100, 100])
  assert.deepEqual(result.monthlyData.map((m) => [m.month, m.revenue]), [["Aug", 0], ["Sept", 0], ["Oct", 0], ["Nov", 0], ["Dec", 50], ["Jan", 100]])
  assert.deepEqual(result.categoryData.map((c) => [c.name, Math.round(c.value)]), [["Ana", 71], ["Budi", 29]])
})

test("the last 30 days still compares with the 30 days before", async () => {
  const { analyze } = await loadTs("lib/analytics.ts", { customerKey: (name) => name.trim().toLowerCase() })
  const result = analyze([sale("Ana", 60, 100, daysAgo(5)), sale("Ana", 30, 50, daysAgo(40))], "last30", now)
  assert.deepEqual([result.totalRevenue, result.revenueGrowth], [100, 100])
})

test("months do not skip at the end of a long month, and products without a price are left out", async () => {
  const { analyze } = await loadTs("lib/analytics.ts", { customerKey: (name) => name.trim().toLowerCase() })
  const result = analyze([sale("Ana", 60, 0, new Date("2027-03-30T10:00:00"))], "all", new Date("2027-03-31T10:00:00"))
  assert.deepEqual(result.monthlyData.map((m) => m.month), ["Oct", "Nov", "Dec", "Jan", "Feb", "Mar"])
  assert.deepEqual([result.totalProducts, result.totalProfit], [0, 0])
})

test("one customer written in two ways counts once", async () => {
  const { analyze } = await loadTs("lib/analytics.ts", { customerKey: (name) => name.trim().toLowerCase() })
  assert.equal(analyze([sale("Ana", 1, 2, now), sale("ana ", 1, 2, now)], "all", now).categoryData.length, 1)
})
