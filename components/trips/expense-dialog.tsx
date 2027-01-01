"use client"

import { useState } from "react"
import { ChoiceField, FormDialog, TextField } from "@/components/uangkuh/form-dialog"
import { localToday } from "@/components/uangkuh/shared"
import { EXPENSE_CATEGORIES, expenseCategoryLabel } from "@/lib/expense-category"
import type { ExpenseInput } from "@/lib/jastip-data"
import { amountText, formatMoney, parseAmount, parseRate, rateText, type CurrencyCode, type Trip, type TripExpense } from "@/lib/trip-money"
import { CurrencyField, RateField } from "./fields"

// Biasanya dibayar dari rumah sebelum berangkat, jadi dalam rupiah
const PAID_AT_HOME = ["Pesawat", "Hotel"]

interface ExpenseDialogProps {
  trip: Trip
  editing: TripExpense | null
  startCategory?: string
  lastRate: number
  onSave: (input: ExpenseInput) => void
  onDelete?: () => void
  onClose: () => void
}

export function ExpenseDialog({ trip, editing, startCategory = "Transport", lastRate, onSave, onDelete, onClose }: ExpenseDialogProps) {
  const [currency, setCurrency] = useState<CurrencyCode>((editing ? editing.exchangeRate === 1 : PAID_AT_HOME.includes(startCategory)) ? "IDR" : trip.currency)
  const [itemName, setItemName] = useState(editing?.itemName ?? (startCategory === "Transport" ? "" : expenseCategoryLabel(startCategory)))
  const [price, setPrice] = useState(amountText(editing?.expensePrice ?? 0, currency))
  const [rate, setRate] = useState(rateText(editing && editing.exchangeRate !== 1 ? editing.exchangeRate : lastRate))
  const [category, setCategory] = useState(editing?.category ?? startCategory)
  const [date, setDate] = useState(editing?.date ?? localToday())
  const [notes, setNotes] = useState(editing?.notes ?? "")
  const [error, setError] = useState("")
  const expensePrice = parseAmount(price, currency)
  const exchangeRate = currency === "IDR" ? 1 : parseRate(rate, currency)

  const submit = () => {
    if (!itemName.trim()) return setError("Enter what you paid for.")
    if (!expensePrice) return setError("The amount must be more than 0.")
    if (!exchangeRate) return setError(`Enter the rate for 1 ${currency}.`)
    if (!date) return setError("Choose a date.")
    onSave({ itemName, expensePrice, exchangeRate, category, date, notes: notes.trim() })
  }

  return (
    <FormDialog title={editing ? "Edit expense" : "Add expense"} error={error} submitLabel={editing ? "Save expense" : "Add expense"} onSubmit={submit} onClose={onClose} onDelete={onDelete}>
      <TextField id="expense-name" label="Paid for" maxLength={200} placeholder="Example: train to Shibuya" value={itemName} onChange={setItemName} />
      <div className="grid grid-cols-2 gap-3">
        {trip.currency !== "IDR" && <ChoiceField id="expense-currency" label="Paid in" value={currency} onChange={(value) => { setCurrency(value as CurrencyCode); setPrice("") }} options={[...new Set([trip.currency, "IDR"])].map((code) => ({ value: code, label: code }))} />}
        <CurrencyField id="expense-price" label="Amount" currency={currency} value={price} onChange={setPrice} />
      </div>
      {currency !== "IDR" && <RateField id="expense-rate" currency={currency} value={rate} onChange={setRate} />}
      {currency !== "IDR" && expensePrice > 0 && exchangeRate > 0 && <p className="text-sm text-muted-foreground">That is {formatMoney(Math.round(expensePrice * exchangeRate))}.</p>}
      <div className="grid grid-cols-2 gap-3">
        <ChoiceField id="expense-category" label="Category" value={category} onChange={setCategory} options={[...new Set<string>([...EXPENSE_CATEGORIES, category])].map((value) => ({ value, label: expenseCategoryLabel(value) }))} />
        <TextField id="expense-date" label="Date" type="date" value={date} onChange={setDate} />
      </div>
      <TextField id="expense-notes" label="Note" maxLength={500} value={notes} onChange={setNotes} />
    </FormDialog>
  )
}
