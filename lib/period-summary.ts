import type { PeriodItem } from "./types"

export interface PeriodSummary {
  totalItems: number
  totalCost: number
  totalRevenue: number
  grossProfit: number
  paidProfit: number
  totalUnpaid: number
  margin: number
  totalExpenses: number
  netProfit: number
}

export function computePeriodSummary(items: PeriodItem[], totalExpenses = 0): PeriodSummary {
  let totalCost = 0
  let totalRevenue = 0
  let grossProfit = 0
  let paidProfit = 0
  let totalUnpaid = 0

  for (const it of items) {
    const cost = Number(it.costInIDR) || 0
    const revenue = Number(it.sellingPrice) || 0
    const profit = revenue - cost
    totalCost += cost
    totalRevenue += revenue
    grossProfit += profit
    if (it.isPaymentReceived) paidProfit += profit
    else totalUnpaid += revenue
  }

  return {
    totalItems: items.length,
    totalCost,
    totalRevenue,
    grossProfit,
    paidProfit,
    totalUnpaid,
    margin: totalRevenue > 0 ? (grossProfit / totalRevenue) * 100 : 0,
    totalExpenses,
    netProfit: grossProfit - totalExpenses,
  }
}
