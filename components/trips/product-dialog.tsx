"use client"

import { useRef, useState } from "react"
import { Camera, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { FormDialog, MoneyField, TextField } from "@/components/uangkuh/form-dialog"
import type { ProductInput } from "@/lib/jastip-data"
import { shrinkPhoto } from "@/lib/shrink-photo"
import { amountText, formatMoney, parseAmount, parseRate, productCost, rateText, suggestPrice, type Product, type Trip } from "@/lib/trip-money"
import { CurrencyField, CustomerField, RateField } from "./fields"

const MARGINS = [10, 15, 20, 25, 30]
const whole = (value: number) => (value ? String(Math.round(value)) : "")

export interface PhotoChange { photo: string | null }

interface ProductDialogProps {
  trip: Trip
  editing: Product | null
  customer?: string
  customerNames: string[]
  shops: string[]
  lastRate: number
  photo?: string
  onSave: (input: ProductInput, change: PhotoChange | null, addAnother: boolean) => void
  onUnpay: () => void
  onDelete?: () => void
  onClose: () => void
}

export function ProductDialog({ trip, editing, customer = "", customerNames, shops, lastRate, photo = "", onSave, onUnpay, onDelete, onClose }: ProductDialogProps) {
  const currency = trip.currency
  const [customerName, setCustomerName] = useState(editing?.customerName ?? customer)
  const [itemName, setItemName] = useState(editing?.itemName ?? "")
  const [price, setPrice] = useState(amountText(editing?.itemPrice ?? 0, currency))
  const [rate, setRate] = useState(rateText(editing?.exchangeRate || lastRate))
  const [extra, setExtra] = useState(whole(editing?.extraCost ?? 0))
  const [selling, setSelling] = useState(whole(editing?.sellingPrice ?? 0))
  const [shop, setShop] = useState(editing?.shop ?? "")
  const [notes, setNotes] = useState(editing?.notes ?? "")
  const [isBought, setIsBought] = useState(editing?.isBought ?? false)
  const [change, setChange] = useState<PhotoChange | null>(null)
  const [reading, setReading] = useState(false)
  const [error, setError] = useState("")
  const [added, setAdded] = useState("")
  const fileInput = useRef<HTMLInputElement>(null)

  const itemPrice = parseAmount(price, currency)
  const exchangeRate = currency === "IDR" ? 1 : parseRate(rate, currency)
  const cost = productCost(itemPrice, exchangeRate, Number(extra))
  const profit = Number(selling) - cost
  const shownPhoto = change ? change.photo : photo

  const save = (addAnother: boolean) => {
    setAdded("")
    if (!customerName.trim()) return setError("Enter the customer’s name.")
    if (!itemName.trim()) return setError("Enter the product name.")
    if (itemPrice > 0 && !exchangeRate) return setError(`Enter the rate for 1 ${currency}.`)
    setError("")
    onSave({ customerName, itemName, itemPrice, exchangeRate, extraCost: Number(extra), sellingPrice: Number(selling), isBought, shop, notes: notes.trim() }, change, addAnother)
    if (!addAnother) return
    setAdded(`${itemName.trim()} added. Enter the next product.`)
    setItemName(""); setPrice(""); setExtra(""); setSelling(""); setNotes(""); setChange(null)
    document.getElementById("product-name")?.focus()
  }

  const pickPhoto = async (file: File) => {
    setReading(true)
    setError("")
    try {
      setChange({ photo: await shrinkPhoto(file) })
    } catch {
      setError("This photo can’t be read. Choose a JPG or PNG photo.")
    } finally {
      setReading(false)
    }
  }

  return (
    <FormDialog title={editing ? "Edit product" : "Add product"} error={error} submitLabel={editing ? "Save product" : "Add product"} onSubmit={() => save(false)} onClose={onClose} onDelete={onDelete}>
      {added && <p role="status" className="text-sm font-medium text-[color:var(--in)]">{added}</p>}
      <CustomerField value={customerName} onChange={setCustomerName} names={customerNames} autoFocus={!editing && !customer} />
      <TextField id="product-name" label="Product" maxLength={200} placeholder="Example: Anello backpack, black" value={itemName} onChange={setItemName} autoFocus={!editing && Boolean(customer)} />
      <div className="grid grid-cols-2 gap-3">
        <CurrencyField id="product-price" label="Price in the shop" currency={currency} value={price} onChange={setPrice} />
        {currency !== "IDR" && <RateField id="product-rate" currency={currency} value={rate} onChange={setRate} />}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <MoneyField id="product-extra" label="Shipping, tax" value={extra} onChange={setExtra} />
        <MoneyField id="product-selling" label="Selling price" value={selling} onChange={setSelling} />
      </div>

      <div className="rounded-md bg-[var(--raised)] p-3">
        <p className="text-sm">
          Costs you <strong className="font-semibold">{formatMoney(Math.round(cost))}</strong>
          {Number(selling) > 0 && <>, {profit < 0 ? "loss" : "profit"} <strong className={`font-semibold ${profit < 0 ? "text-[color:var(--out)]" : "text-[color:var(--in)]"}`}>{formatMoney(Math.abs(Math.round(profit)))}</strong></>}
        </p>
        {cost > 0 && (
          <div role="group" aria-label="Set the selling price from a margin" className="mt-2 flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-sm text-muted-foreground">Set margin</span>
            {MARGINS.map((margin) => {
              const suggested = suggestPrice(cost, margin)
              return (
                <button key={margin} type="button" aria-label={`${margin}% margin, ${formatMoney(suggested)}`} aria-pressed={Number(selling) === suggested} onClick={() => setSelling(String(suggested))} className={`h-10 rounded border px-2.5 text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring ${Number(selling) === suggested ? "border-[color:var(--in)] bg-[var(--in)] text-[color:var(--on-bright)]" : "border-input hover:bg-accent"}`}>
                  {margin}%
                </button>
              )
            })}
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 items-end gap-3">
        <div>
          <TextField id="product-shop" label="Shop" list="trip-shops" maxLength={100} placeholder="Example: Loft" value={shop} onChange={setShop} />
          <datalist id="trip-shops">{shops.map((name) => <option key={name} value={name} />)}</datalist>
        </div>
        <label className="flex h-11 items-center gap-2"><input type="checkbox" className="h-5 w-5 accent-[hsl(var(--primary))]" checked={isBought} onChange={(e) => setIsBought(e.target.checked)} />Already bought</label>
      </div>

      <div>
        <input ref={fileInput} type="file" accept="image/*" className="hidden" aria-label="Product photo" onChange={(e) => { const file = e.target.files?.[0]; if (file) void pickPhoto(file); e.currentTarget.value = "" }} />
        {shownPhoto ? (
          <div className="flex items-center gap-3">
            <img src={shownPhoto} alt="Product" className="h-20 w-20 rounded object-cover" />
            <Button type="button" variant="ghost" className="h-11" onClick={() => setChange(photo ? { photo: null } : null)}><X className="h-4 w-4" />Remove photo</Button>
          </div>
        ) : (
          <Button type="button" variant="outline" className="h-11 w-full" disabled={reading} onClick={() => fileInput.current?.click()}><Camera className="h-4 w-4" />{reading ? "Reading photo…" : "Add photo"}</Button>
        )}
      </div>

      <div>
        <Label htmlFor="product-notes">Note</Label>
        <Textarea id="product-notes" className="mt-1" rows={2} maxLength={1500} placeholder="Size, color or link" value={notes} onChange={(e) => setNotes(e.target.value)} />
      </div>
      {editing?.isPaymentReceived && (
        <p className="text-sm text-muted-foreground">Marked as paid. <button type="button" className="min-h-11 rounded font-medium text-foreground underline underline-offset-4" onClick={onUnpay}>Mark as not paid</button></p>
      )}
      {!editing && <Button type="button" variant="outline" className="h-11 w-full" onClick={() => save(true)}>Add, then enter another</Button>}
    </FormDialog>
  )
}
