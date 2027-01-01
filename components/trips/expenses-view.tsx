"use client"

import { Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { formatDate } from "@/components/uangkuh/shared"
import { expenseCategoryLabel } from "@/lib/expense-category"
import { formatMoney, type Trip, type TripExpense, type TripSummary } from "@/lib/trip-money"
import { Payback } from "./payback"

const MAIN_COSTS = ["Pesawat", "Hotel", "Transport"]

interface ExpensesViewProps {
  trip: Trip
  summary: TripSummary
  expenses: TripExpense[]
  onAdd: (category: string) => void
  onEdit: (expense: TripExpense) => void
}

export function ExpensesView({ trip, summary, expenses, onAdd, onEdit }: ExpensesViewProps) {
  const missing = MAIN_COSTS.filter((category) => !expenses.some((expense) => expense.category === category))
  const shortcuts = missing.length > 0 && (
    <div className="flex flex-wrap gap-2">
      {missing.map((category) => <Button key={category} variant="outline" className="h-11" onClick={() => onAdd(category)}><Plus className="h-4 w-4" />{expenseCategoryLabel(category)}</Button>)}
    </div>
  )
  if (!expenses.length) {
    return (
      <div className="py-10">
        <p className="text-lg font-semibold">What does this trip cost you?</p>
        <p className="mb-5 mt-1 max-w-prose text-muted-foreground">Add your flight, hotel, transport and food. You then see whether your jastip profit pays for the trip.</p>
        {shortcuts}
      </div>
    )
  }
  const days = [...new Set(expenses.map((expense) => expense.date))].sort().reverse()

  return (
    <div className="pt-6">
      <Payback summary={summary} expenses={expenses} />
      {shortcuts && <div className="mt-8">{shortcuts}</div>}
      {days.map((day) => (
        <section key={day} className="mt-8">
          <h3 className="border-b pb-2 text-sm text-muted-foreground">{formatDate(day, { weekday: "long", day: "numeric", month: "long" })}</h3>
          <ul className="divide-y">
            {expenses.filter((expense) => expense.date === day).map((expense) => (
              <li key={expense.id}>
                <button type="button" aria-label={`Edit ${expense.itemName}`} onClick={() => onEdit(expense)} className="-mx-2 flex min-h-14 w-[calc(100%+1rem)] items-center gap-3 rounded px-2 py-2 text-left outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring">
                  <span className="min-w-0 flex-1">
                    <span className="block break-words font-medium">{expense.itemName}</span>
                    <span className="block text-sm text-muted-foreground">{[expenseCategoryLabel(expense.category), expense.notes].filter((text) => text && text !== expense.itemName).join(", ")}</span>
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
