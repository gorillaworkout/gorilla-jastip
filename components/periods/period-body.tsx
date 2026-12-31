"use client"

import { Period, PeriodItem } from "@/lib/types"
import { Card, CardContent } from "@/components/ui/card"
import { Package, Plus, User } from "lucide-react"
import { CustomerGroup } from "./customer-group"
import { computePeriodSummary } from "@/lib/period-summary"

function SummaryTile({ label, value, tone, highlight }: { label: string; value: string; tone: string; highlight?: boolean }) {
  return (
    <div className={`text-center p-2 rounded-lg border ${highlight ? "bg-emerald-50 border-emerald-200" : "bg-white"}`}>
      <div className={`text-xs sm:text-sm font-bold break-words ${tone}`}>{value}</div>
      <div className="text-xs text-gray-600">{label}</div>
    </div>
  )
}

interface PeriodBodyProps {
  period: Period
  expandedCustomers: Set<string>
  onAddCustomer: (period: Period) => void
  onEditCustomer: (period: Period, customerName: string, items: PeriodItem[]) => void
  onEditItem: (item: PeriodItem) => void
  onDeleteItem: (itemId: string) => void
  onToggleCustomerExpanded: (customerKey: string) => void
  formatCurrency: (amount: number) => string
  onRefreshPeriods: () => void
  onOptimisticCustomerPayment: (periodId: string, customerName: string, isPaid: boolean) => void
}

export function PeriodBody({
  period,
  expandedCustomers,
  onAddCustomer,
  onEditCustomer,
  onEditItem,
  onDeleteItem,
  onToggleCustomerExpanded,
  formatCurrency,
  onRefreshPeriods,
  onOptimisticCustomerPayment,
}: PeriodBodyProps) {
  const summary = computePeriodSummary(period.items, period.totalExpenses || 0)

  return (
    <Card className="shadow-md">
      <div className="p-3 bg-gray-50 border-b space-y-2 sm:space-y-3">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3">
          <SummaryTile label="Total Item" value={String(summary.totalItems)} tone="text-blue-600" />
          <SummaryTile label="Modal (Harga Beli)" value={formatCurrency(summary.totalCost)} tone="text-gray-800" />
          <SummaryTile label="Penjualan (Harga Jual)" value={formatCurrency(summary.totalRevenue)} tone="text-green-600" />
          <SummaryTile
            label={`Untung Kotor · margin ${summary.margin.toFixed(1)}%`}
            value={formatCurrency(summary.grossProfit)}
            tone={summary.grossProfit >= 0 ? "text-emerald-600" : "text-red-600"}
          />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3">
          <SummaryTile label="Untung Sudah Dibayar" value={formatCurrency(summary.paidProfit)} tone="text-blue-600" />
          <SummaryTile label="Belum Dibayar" value={formatCurrency(summary.totalUnpaid)} tone="text-amber-600" />
          <SummaryTile label="Pengeluaran Trip" value={formatCurrency(summary.totalExpenses)} tone="text-red-600" />
          <SummaryTile
            label="Untung Bersih"
            value={formatCurrency(summary.netProfit)}
            tone={summary.netProfit >= 0 ? "text-emerald-700" : "text-red-700"}
            highlight
          />
        </div>
      </div>

      <CardContent className="p-3 sm:p-4">
        {period.items.length > 0 ? (
          <div className="space-y-3 sm:space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-3 sm:mb-4">
              <div className="flex items-center gap-2">
                <div className="p-1.5 sm:p-2 bg-purple-500 rounded-lg">
                  <Package className="w-3 h-3 sm:w-4 sm:h-4 text-white" />
                </div>
                <h3 className="text-sm sm:text-base font-semibold">Data Customer</h3>
              </div>
              <button
                onClick={() => onAddCustomer(period)}
                className="px-3 sm:px-4 py-2 text-xs sm:text-sm bg-blue-500 text-white rounded-lg hover:bg-blue-600 flex items-center justify-center gap-1 sm:gap-2 w-full sm:w-auto"
              >
                <Plus className="w-3 h-3 sm:w-4 sm:h-4" />
                <span className="hidden sm:inline">Tambah Orderan</span>
                <span className="sm:hidden">Tambah Orderan</span>
              </button>
            </div>
            {(() => {
              const customerGroups = period.items.reduce((groups, item) => {
                if (!groups[item.customerName]) {
                  ;(groups as any)[item.customerName] = []
                }
                ;(groups as any)[item.customerName].push(item)
                return groups
              }, {} as Record<string, typeof period.items>)

              return Object.entries(customerGroups).map(([customerName, items]) => {
                const customerKey = `${period.id}-${customerName}`
                const isExpanded = expandedCustomers.has(customerKey)

                return (
                  <CustomerGroup
                    key={customerKey}
                    customerKey={customerKey}
                    customerName={customerName}
                    items={items}
                    period={period}
                    isExpanded={isExpanded}
                    onToggleExpanded={onToggleCustomerExpanded}
                    onEditCustomer={onEditCustomer}
                    onEditItem={onEditItem}
                    onDeleteItem={onDeleteItem}
                    formatCurrency={formatCurrency}
                    onRefresh={onRefreshPeriods}
                    onOptimisticPayment={(customerName, paid) => onOptimisticCustomerPayment(period.id, customerName, paid)}
                  />
                )
              })
            })()}
          </div>
        ) : (
          <div className="text-center py-6 sm:py-8">
            <div className="p-3 sm:p-4 bg-gray-100 rounded-full w-12 h-12 sm:w-16 sm:h-16 mx-auto mb-3 sm:mb-4 flex items-center justify-center">
              <User className="h-6 w-6 sm:h-8 sm:w-8 text-gray-400" />
            </div>
            <h3 className="text-sm sm:text-base font-medium mb-2">Belum ada customer</h3>
            <p className="text-gray-500 text-xs sm:text-sm mb-3 sm:mb-4">Tambahkan data customer pertama untuk periode ini</p>
            <button
              onClick={() => onAddCustomer(period)}
              className="px-3 sm:px-4 py-2 text-xs sm:text-sm bg-blue-500 text-white rounded-lg hover:bg-blue-600 w-full sm:w-auto"
            >
              <Plus className="w-3 h-3 sm:w-4 sm:h-4 inline mr-1 sm:mr-2" />
              Tambah Customer Pertama
            </button>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

export default PeriodBody


