"use client"

import { Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { formatDate } from "@/components/uangkuh/shared"
import { expenseCategoryLabel } from "@/lib/expense-category"
import { formatMoney, type Trip, type TripExpense } from "@/lib/trip-money"

export function ExpensesView({ trip, expenses, onAdd, onEdit }: { trip: Trip; expenses: TripExpense[]; onAdd: () => void; onEdit: (expense: TripExpense) => void }) {
  if (!expenses.length) {
    return (
      <div className="py-10">
        <p className="text-lg font-semibold">No trip expenses yet.</p>
        <p className="mt-1 max-w-prose text-muted-foreground">Add trains, food, luggage and anything else this trip costs you. They come off your profit.</p>
        <Button className="mt-5 h-12 px-6 text-base" onClick={onAdd}><Plus className="h-5 w-5" />Add expense</Button>
      </div>
    )
  }
  const totals = new Map<string, number>()
  for (const expense of expenses) totals.set(expense.category, (totals.get(expense.category) ?? 0) + expense.totalInIDR)
  const days = [...new Set(expenses.map((expense) => expense.date))].sort().reverse()

  return (
    <div className="pt-5">
      <p className="text-muted-foreground">
        {[...totals].sort((a, b) => b[1] - a[1]).map(([category, total], i) => (
          <span key={category}>{i > 0 && ", "}{expenseCategoryLabel(category)} <strong className="font-semibold text-foreground">{formatMoney(Math.round(total))}</strong></span>
        ))}
      </p>
      {days.map((day) => (
        <section key={day} className="mt-5">
          <h3 className="border-b pb-2 text-sm text-muted-foreground">{formatDate(day, { weekday: "long", day: "numeric", month: "long" })}</h3>
          <ul className="divide-y">
            {expenses.filter((expense) => expense.date === day).map((expense) => (
              <li key={expense.id}>
                <button type="button" aria-label={`Edit ${expense.itemName}`} onClick={() => onEdit(expense)} className="-mx-2 flex min-h-14 w-[calc(100%+1rem)] items-center gap-3 rounded px-2 py-2 text-left outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring">
                  <span className="min-w-0 flex-1">
                    <span className="block break-words font-medium">{expense.itemName}</span>
                    <span className="block text-sm text-muted-foreground">{expenseCategoryLabel(expense.category)}{expense.notes && `, ${expense.notes}`}</span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block font-semibold">{formatMoney(Math.round(expense.totalInIDR))}</span>
                    {expense.exchangeRate !== 1 && <span className="block text-sm text-muted-foreground">{formatMoney(expense.expensePrice, trip.currency)}</span>}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
