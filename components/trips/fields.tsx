"use client"

import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { TextField } from "@/components/uangkuh/form-dialog"
import { CURRENCIES, formatMoney, isUnusualRate, parseRate, type CurrencyCode } from "@/lib/trip-money"

interface FieldProps {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
}

export function CurrencyField({ id, label, value, onChange, currency, placeholder }: FieldProps & { currency: CurrencyCode; placeholder?: string }) {
  return (
    <div className="min-w-0">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative mt-1">
        <Input id={id} className="h-11 pr-14 font-semibold" inputMode={CURRENCIES[currency].decimals ? "decimal" : "numeric"} autoComplete="off" maxLength={18} placeholder={placeholder ?? "0"} value={value} onChange={(e) => onChange(e.target.value)} />
        <span aria-hidden className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-muted-foreground">{currency}</span>
      </div>
    </div>
  )
}

export function RateField({ id, currency, label = `Rate for 1 ${currency}`, value, onChange }: Omit<FieldProps, "label"> & { label?: string; currency: CurrencyCode }) {
  const rate = parseRate(value, currency)
  return (
    <div className="min-w-0">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative mt-1">
        <Input id={id} className="h-11 pl-10 font-semibold" inputMode="decimal" autoComplete="off" maxLength={14} placeholder={String(CURRENCIES[currency].typical)} value={value} onChange={(e) => onChange(e.target.value)} />
        <span aria-hidden className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-muted-foreground">Rp</span>
      </div>
      {isUnusualRate(rate, currency) && (
        <p className="mt-1 text-sm text-[color:var(--near)]">Check this rate. 1 {currency} is usually near {formatMoney(CURRENCIES[currency].typical)}.</p>
      )}
    </div>
  )
}

export function CustomerField({ value, onChange, names, autoFocus }: { value: string; onChange: (value: string) => void; names: string[]; autoFocus?: boolean }) {
  return (
    <>
      <TextField id="trip-customer" label="Customer" list="trip-customers" maxLength={100} placeholder="Example: Dewi" value={value} onChange={onChange} autoFocus={autoFocus} />
      <datalist id="trip-customers">{names.map((name) => <option key={name} value={name} />)}</datalist>
    </>
  )
}
