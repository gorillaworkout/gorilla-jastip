"use client"

import { useState, useEffect, useMemo } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

import { Badge } from "@/components/ui/badge"
import {
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
} from "recharts"
import { TrendingUp, DollarSign, Package, Percent } from "lucide-react"
import { useAuth } from "@/contexts/auth-context"
import { AuthGuard } from "@/components/auth/auth-guard"
import { Sidebar } from "@/components/layout/sidebar"
import { MobileHeader } from "@/components/layout/mobile-header"
import { PeriodsService } from "@/lib/periods-service"
import { axisAmount } from "@/lib/axis-amount"
import type { Period, PeriodItem } from "@/lib/types"

interface AnalyticsData {
  totalRevenue: number
  totalProfit: number
  totalProducts: number
  averageMargin: number
  revenueGrowth: number
  profitGrowth: number
  monthlyData: Array<{
    month: string
    revenue: number
    profit: number
    products: number
  }>
  categoryData: Array<{
    name: string
    value: number
    profit: number
  }>
  topProducts: Array<{
    name: string
    profit: number
    margin: number
    category: string
  }>
}

function AnalyticsContent() {
  const { user } = useAuth()
  const [selectedPeriod, setSelectedPeriod] = useState("all")
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      minimumFractionDigits: 0,
    }).format(amount)
  }

  const COLORS = ["#3b82f6", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6"]

  useEffect(() => {
    if (!user) return

    const load = async () => {
      try {
        setLoading(true)
        setError("")
        const periods: Period[] = await PeriodsService.getPeriods()
        let targetPeriodIds: string[] = []
        if (selectedPeriod === "current") {
          const active = periods.find((p) => p.isActive)
          if (active) targetPeriodIds = [active.id]
        } else {
          targetPeriodIds = periods.map((p) => p.id)
        }
        const itemsArrays = await Promise.all(
          targetPeriodIds.map((id) => PeriodsService.getPeriodItems(id))
        )
        let items: PeriodItem[] = itemsArrays.flat()
        const comparisonItems = items
        if (selectedPeriod === "last30") {
          const cutoff = new Date()
          cutoff.setDate(cutoff.getDate() - 30)
          items = items.filter((it) => it.createdAt >= cutoff)
        }
        const totalRevenue = items.reduce((sum, it) => sum + it.sellingPrice, 0)
        const totalProfit = items.reduce((sum, it) => sum + it.profit, 0)
        const totalProducts = items.length
        const averageMargin = totalRevenue > 0 ? (totalProfit / totalRevenue) * 100 : 0
        const now = new Date()
        const last30Start = new Date(now)
        last30Start.setDate(now.getDate() - 30)
        const prev30Start = new Date(now)
        prev30Start.setDate(now.getDate() - 60)
        const last30Items = comparisonItems.filter((it) => it.createdAt >= last30Start)
        const prev30Items = comparisonItems.filter((it) => it.createdAt < last30Start && it.createdAt >= prev30Start)
        const last30Revenue = last30Items.reduce((s, it) => s + it.sellingPrice, 0)
        const prev30Revenue = prev30Items.reduce((s, it) => s + it.sellingPrice, 0)
        const last30Profit = last30Items.reduce((s, it) => s + it.profit, 0)
        const prev30Profit = prev30Items.reduce((s, it) => s + it.profit, 0)
        const revenueGrowth = prev30Revenue > 0 ? ((last30Revenue - prev30Revenue) / prev30Revenue) * 100 : 0
        const profitGrowth = prev30Profit > 0 ? ((last30Profit - prev30Profit) / prev30Profit) * 100 : 0
        const monthKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`
        const monthLabel = (d: Date) => d.toLocaleString("en-GB", { month: "short" })
        const byMonth = new Map<string, { date: Date; revenue: number; profit: number; products: number }>()
        const sixMonthsAgo = new Date(now)
        sixMonthsAgo.setMonth(now.getMonth() - 5)
        for (let i = 0; i < 6; i++) {
          const d = new Date(sixMonthsAgo)
          d.setMonth(sixMonthsAgo.getMonth() + i)
          byMonth.set(monthKey(d), { date: d, revenue: 0, profit: 0, products: 0 })
        }
        for (const it of items) {
          const key = monthKey(it.createdAt)
          const entry = byMonth.get(key)
          if (entry) {
            entry.revenue += it.sellingPrice
            entry.profit += it.profit
            entry.products += 1
          }
        }
        const monthlyData = Array.from(byMonth.values())
          .sort((a, b) => a.date.getTime() - b.date.getTime())
          .map((m) => ({ month: monthLabel(m.date), revenue: m.revenue, profit: m.profit, products: m.products }))
        const byCustomer = new Map<string, { revenue: number; profit: number }>()
        for (const it of items) {
          const cur = byCustomer.get(it.customerName) || { revenue: 0, profit: 0 }
          cur.revenue += it.sellingPrice
          cur.profit += it.profit
          byCustomer.set(it.customerName, cur)
        }
        const totalRevenueForShare = Array.from(byCustomer.values()).reduce((s, v) => s + v.revenue, 0)
        let categoryData = Array.from(byCustomer.entries()).map(([name, v]) => ({
          name,
          value: totalRevenueForShare > 0 ? (v.revenue / totalRevenueForShare) * 100 : 0,
          profit: v.profit,
        }))
        categoryData.sort((a, b) => b.value - a.value)
        if (categoryData.length > 5) {
          const top4 = categoryData.slice(0, 4)
          const others = categoryData.slice(4)
          const othersAgg = others.reduce(
            (acc, cur) => ({ name: "Other", value: acc.value + cur.value, profit: acc.profit + cur.profit }),
            { name: "Other", value: 0, profit: 0 }
          )
          categoryData = [...top4, othersAgg]
        }
        const topProducts = [...items]
          .sort((a, b) => b.profit - a.profit)
          .slice(0, 5)
          .map((it) => ({ name: it.itemName || "Item", profit: it.profit, margin: Number(it.margin.toFixed(1)), category: it.customerName }))

        setAnalytics({
          totalRevenue,
          totalProfit,
          totalProducts,
          averageMargin: Number(averageMargin.toFixed(1)),
          revenueGrowth: Number(revenueGrowth.toFixed(1)),
          profitGrowth: Number(profitGrowth.toFixed(1)),
          monthlyData,
          categoryData,
          topProducts,
        })
      } catch (err) {
        console.error("Failed to load analytics:", err)
        setError(err instanceof Error ? err.message : "Could not load analytics")
        setAnalytics({
          totalRevenue: 0,
          totalProfit: 0,
          totalProducts: 0,
          averageMargin: 0,
          revenueGrowth: 0,
          profitGrowth: 0,
          monthlyData: [],
          categoryData: [],
          topProducts: [],
        })
      } finally {
        setLoading(false)
      }
    }

    load()
  }, [user, selectedPeriod])

  if (!analytics || loading) {
    return (
      <div className="flex min-h-[100dvh] bg-background">
        <Sidebar />
        <main className="flex-1 min-w-0 overflow-auto">
          <div className="flex items-center justify-center min-h-[60vh] p-6">
            <div className="text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
              <p className="text-muted-foreground">Loading analytics...</p>
            </div>
          </div>
        </main>
      </div>
    )
  }

  return (
    <div className="flex min-h-[100dvh] bg-background">
      <Sidebar />
      <main className="flex-1 min-w-0 overflow-auto">
        <MobileHeader title="Analytics" />
        <div className="max-w-7xl mx-auto px-3 sm:px-4 md:px-6 lg:px-8 py-3 sm:py-4 md:py-6 space-y-4 sm:space-y-6">
          {error && <div role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">Could not load analytics: {error}</div>}
          {/* Mobile-first header */}
          <div className="flex flex-col gap-3 sm:gap-4">
            <div>
              <h1 className="text-lg sm:text-xl md:text-2xl lg:text-3xl font-bold">Analytics</h1>
              <p className="text-muted-foreground text-sm sm:text-base">Insights into your jastip business</p>
            </div>

            <div className="max-w-sm">
              <Select value={selectedPeriod} onValueChange={setSelectedPeriod}>
                <SelectTrigger className="w-full mobile-input">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All periods</SelectItem>
                  <SelectItem value="current">Active period</SelectItem>
                  <SelectItem value="last30">Last 30 days</SelectItem>
                </SelectContent>
              </Select>

            </div>
          </div>

          {/* Mobile-first summary cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total revenue</CardTitle>
                <DollarSign className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-sm sm:text-base md:text-xl lg:text-2xl font-bold break-words">{formatCurrency(analytics.totalRevenue)}</div>
                <div className="flex items-center text-xs text-green-600 mt-1">
                  <TrendingUp className="h-3 w-3 mr-1" />{analytics.revenueGrowth >= 0 ? "+" : ""}{analytics.revenueGrowth}% vs previous period
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total profit</CardTitle>
                <TrendingUp className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-sm sm:text-base md:text-xl lg:text-2xl font-bold text-green-600 break-words">
                  {formatCurrency(analytics.totalProfit)}
                </div>
                <div className="flex items-center text-xs text-green-600 mt-1">
                  <TrendingUp className="h-3 w-3 mr-1" />{analytics.profitGrowth >= 0 ? "+" : ""}{analytics.profitGrowth}% vs previous period
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total products</CardTitle>
                <Package className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-sm sm:text-base md:text-xl lg:text-2xl font-bold">{analytics.totalProducts}</div>
                <p className="text-xs text-muted-foreground mt-1">Products sold</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Average margin</CardTitle>
                <Percent className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-sm sm:text-base md:text-xl lg:text-2xl font-bold text-green-600">{analytics.averageMargin}%</div>
                <p className="text-xs text-muted-foreground mt-1">Profit margin</p>
              </CardContent>
            </Card>
          </div>

          {/* Mobile-first charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Revenue Trend */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Revenue & profit trend</CardTitle>
                <CardDescription>Month by month</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-64 w-full">
                  {analytics.monthlyData.some((month) => month.products > 0) ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={analytics.monthlyData}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="month" />
                        <YAxis tickFormatter={axisAmount} />
                        <Tooltip
                          formatter={(value: number) => [formatCurrency(value), ""]}
                          labelFormatter={(label) => `Month ${label}`}
                        />
                        <Line type="monotone" dataKey="revenue" stroke="#3b82f6" strokeWidth={2} name="Revenue" />
                        <Line type="monotone" dataKey="profit" stroke="#10b981" strokeWidth={2} name="Profit" />
                      </LineChart>
                    </ResponsiveContainer>
                  ) : (
                    <p className="grid h-full place-items-center text-center text-sm text-muted-foreground">
                      No sales in the last six months for this selection.
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Category Distribution */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Customer distribution</CardTitle>
                <CardDescription>By share of revenue</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-64 w-full">
                  {analytics.categoryData.length === 0 ? (
                    <p className="grid h-full place-items-center text-sm text-muted-foreground">No customers yet.</p>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={analytics.categoryData}
                          cx="50%"
                          cy="50%"
                          outerRadius={80}
                          fill="#8884d8"
                          dataKey="value"
                          label={({ name, value }) => `${name} ${value?.toFixed(1)}%`}
                        >
                          {analytics.categoryData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip formatter={(value: number) => [`${(value as number).toFixed(1)}%`, "Percentage"]} />
                      </PieChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Top Products - Mobile optimized */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Top 5 products</CardTitle>
              <CardDescription>By highest profit</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {analytics.topProducts.length === 0 && <p className="text-sm text-muted-foreground">No products yet.</p>}
                {analytics.topProducts.map((product, index) => (
                  <div key={product.name + index} className="flex items-center justify-between p-3 rounded-lg border">
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                      <div className="flex-shrink-0 w-8 h-8 bg-primary/10 rounded-full flex items-center justify-center">
                        <span className="text-sm font-medium text-primary">#{index + 1}</span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium truncate">{product.name}</p>
                        <div className="flex items-center gap-2 mt-1">
                          <Badge variant="secondary" className="text-xs">
                            {product.category}
                          </Badge>
                          <span className="text-sm text-green-600 font-medium">{product.margin}%</span>
                        </div>
                      </div>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className="font-semibold text-green-600">{formatCurrency(product.profit)}</p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  )
}

export default function AnalyticsPage() {
  return (
    <AuthGuard>
      <AnalyticsContent />
    </AuthGuard>
  )
}
