"use client"

import { useMemo, useState } from "react"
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
import { AuthGuard } from "@/components/auth/auth-guard"
import { Sidebar } from "@/components/layout/sidebar"
import { MobileHeader } from "@/components/layout/mobile-header"
import { useJastip } from "@/components/trips/use-jastip"
import { analyze } from "@/lib/analytics"
import { axisAmount } from "@/lib/axis-amount"

function AnalyticsContent() {
  const { trips, products, loading, failed } = useJastip()
  const [selection, setSelection] = useState("all")
  const analytics = useMemo(
    () => analyze(selection === "all" || selection === "last30" ? products : products.filter((p) => p.tripId === selection), selection === "last30" ? "last30" : "all", new Date()),
    [products, selection],
  )

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      minimumFractionDigits: 0,
    }).format(amount)
  }

  const COLORS = ["#3b82f6", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6"]

  if (loading && !failed) {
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
          {failed && <div role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">Could not load analytics. Check your connection and reload the page.</div>}
          {/* Mobile-first header */}
          <div className="flex flex-col gap-3 sm:gap-4">
            <div>
              <h1 className="text-lg sm:text-xl md:text-2xl lg:text-3xl font-bold">Analytics</h1>
              <p className="text-muted-foreground text-sm sm:text-base">Insights into your jastip business</p>
            </div>

            <div className="max-w-sm">
              <Select value={selection} onValueChange={setSelection}>
                <SelectTrigger className="w-full mobile-input" aria-label="Trip">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All trips</SelectItem>
                  <SelectItem value="last30">Last 30 days</SelectItem>
                  {[...trips].sort((a, b) => b.startDate.localeCompare(a.startDate)).map((trip) => <SelectItem key={trip.id} value={trip.id}>{trip.name}</SelectItem>)}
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
                <p className="mt-1 text-xs text-muted-foreground">{analytics.revenueGrowth >= 0 ? "+" : ""}{analytics.revenueGrowth}% in the last 30 days</p>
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
                <p className="mt-1 text-xs text-muted-foreground">{analytics.profitGrowth >= 0 ? "+" : ""}{analytics.profitGrowth}% in the last 30 days</p>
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
                <p className="text-xs text-muted-foreground mt-1">Before trip expenses</p>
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
