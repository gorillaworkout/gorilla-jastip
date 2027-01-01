"use client"

import { useState } from "react"
import { ChoiceField } from "@/components/uangkuh/form-dialog"
import { CURRENCIES, amountText, isCurrency, parseAmount, parseRate, productCost, rateText, suggestPrice, type CurrencyCode } from "@/lib/trip-money"
import { CurrencyField, RateField } from "./fields"
import { TripFigures } from "./trip-figures"

const EXAMPLE_PRICES: Partial<Record<CurrencyCode, number>> = { JPY: 6800, KRW: 62000, THB: 1450, SGD: 59, USD: 45 }
const MARGINS = [10, 20, 30]

export function ProfitDemo() {
  const [currency, setCurrency] = useState<CurrencyCode>("JPY")
  const [price, setPrice] = useState(amountText(6800, "JPY"))
  const [rate, setRate] = useState(rateText(CURRENCIES.JPY.typical))
  const [margin, setMargin] = useState(20)
  const cost = productCost(parseAmount(price, currency), parseRate(rate, currency))
  const sales = suggestPrice(cost, margin)

  const change = (value: string) => {
    if (!isCurrency(value)) return
    setCurrency(value)
    setPrice(amountText(EXAMPLE_PRICES[value]!, value))
    setRate(rateText(CURRENCIES[value].typical))
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[19rem_1fr] lg:gap-14">
      <div className="space-y-4">
        <ChoiceField id="demo-currency" label="You shop in" value={currency} onChange={change} options={Object.keys(EXAMPLE_PRICES).map((code) => ({ value: code, label: CURRENCIES[code as CurrencyCode].name }))} />
        <div className="grid grid-cols-2 gap-3">
          <CurrencyField id="demo-price" label="Price in the shop" currency={currency} value={price} onChange={setPrice} />
          <RateField id="demo-rate" currency={currency} value={rate} onChange={setRate} />
        </div>
        <div role="group" aria-label="Margin" className="grid grid-cols-3 gap-2">
          {MARGINS.map((value) => (
            <button key={value} type="button" aria-pressed={margin === value} onClick={() => setMargin(value)} className={`h-11 rounded border font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring ${margin === value ? "border-[color:var(--in)] bg-[var(--in)] text-[color:var(--on-bright)]" : "border-input hover:bg-accent"}`}>{value}%</button>
          ))}
        </div>
      </div>
      <div aria-live="polite"><TripFigures summary={{ products: 1, toBuy: 0, unpriced: 0, sales, cost, grossProfit: sales - cost, margin, expenses: 0, netProfit: sales - cost, received: 0, unpaid: sales }} /></div>
    </div>
  )
}
