"use client"

import { useState } from "react"
import { ChoiceField, FormDialog, TextField } from "@/components/uangkuh/form-dialog"
import { localToday } from "@/components/uangkuh/shared"
import type { TripInput } from "@/lib/jastip-data"
import { CURRENCIES, isCurrency, parseRate, rateText, type CurrencyCode, type Trip } from "@/lib/trip-money"
import { RateField } from "./fields"

const OPTIONS = Object.entries(CURRENCIES).map(([value, { name }]) => ({ value, label: `${name} (${value})` }))

interface TripDialogProps {
  editing: Trip | null
  lastCurrency?: CurrencyCode
  onSave: (input: TripInput) => void
  onDelete?: () => void
  onClose: () => void
}

export function TripDialog({ editing, lastCurrency = "JPY", onSave, onDelete, onClose }: TripDialogProps) {
  const [name, setName] = useState(editing?.name ?? "")
  const [startDate, setStartDate] = useState(editing?.startDate ?? localToday())
  const [endDate, setEndDate] = useState(editing?.endDate ?? "")
  const [currency, setCurrency] = useState<CurrencyCode>(editing?.currency ?? lastCurrency)
  const [rate, setRate] = useState(rateText(editing?.usualRate ?? 0))
  const [error, setError] = useState("")

  const submit = () => {
    if (!name.trim()) return setError("Enter a trip name, for example Tokyo March.")
    if (!startDate || !endDate) return setError("Choose both dates.")
    if (endDate < startDate) return setError("The last day must be on or after the first day.")
    onSave({ name, startDate, endDate, currency, usualRate: currency === "IDR" ? 1 : parseRate(rate, currency) })
  }

  return (
    <FormDialog title={editing ? "Edit trip" : "New trip"} error={error} submitLabel={editing ? "Save trip" : "Create trip"} onSubmit={submit} onClose={onClose} onDelete={onDelete}>
      <TextField id="trip-name" label="Trip name" maxLength={100} placeholder="Example: Tokyo March" value={name} onChange={setName} />
      <div className="grid grid-cols-2 gap-3">
        <TextField id="trip-start" label="First day" type="date" value={startDate} onChange={setStartDate} />
        <TextField id="trip-end" label="Last day" type="date" value={endDate} onChange={setEndDate} />
      </div>
      <ChoiceField id="trip-currency" label="Currency you shop in" value={currency} onChange={(value) => { if (isCurrency(value) && value !== currency) { setCurrency(value); setRate("") } }} options={OPTIONS} />
      {currency !== "IDR" && <RateField id="trip-rate" currency={currency} value={rate} onChange={setRate} />}
      {editing && currency !== editing.currency && <p className="text-sm text-[color:var(--near)]">Products and expenses you already added keep their numbers. Check them after you save.</p>}
    </FormDialog>
  )
}
