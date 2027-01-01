"use client"

import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { TextField } from "@/components/uangkuh/form-dialog"
import { formTitle, type OrderForm, type OrderFormInput, type OrderRequest } from "@/lib/jastip-data"
import { plural } from "@/lib/plural"
import type { Trip } from "@/lib/trip-money"

interface LinkViewProps {
  trip: Trip
  form: OrderForm | null
  requests: OrderRequest[]
  sellerName: string
  onSave: (input: OrderFormInput, message: string) => void
  onAccept: (request: OrderRequest) => void
  onRemove: (request: OrderRequest) => void
  onRemoveAll: () => void
  onReplace: (input: OrderFormInput) => void
}

export function LinkView({ trip, form, requests, sellerName, onSave, onAccept, onRemove, onRemoveAll, onReplace }: LinkViewProps) {
  const [seller, setSeller] = useState(form?.sellerName ?? sellerName)
  const [note, setNote] = useState(form?.note ?? "")
  const [copied, setCopied] = useState(false)
  const formId = form?.id
  useEffect(() => {
    if (!form) return
    setSeller(form.sellerName)
    setNote(form.note)
    // Hanya saat formulir berganti, supaya ketikan tidak tertimpa permintaan yang baru masuk
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formId])

  if (trip.orderFormId && !form) return <p role="status" className="py-10 text-muted-foreground">Loading the order link…</p>

  const url = form ? `${window.location.origin}/order/${form.id}` : ""
  const input = (isOpen: boolean): OrderFormInput => ({ title: formTitle(trip.name), sellerName: seller.trim(), note: note.trim(), isOpen })
  const changed = form && (seller.trim() !== form.sellerName || note.trim() !== form.note)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
    } catch {
      document.querySelector<HTMLInputElement>("#order-url")?.select()
    }
  }

  return (
    <div className="pt-5">
      {requests.length > 0 && (
        <section aria-labelledby="order-requests" className="mb-8">
          <h3 id="order-requests" className="text-lg font-semibold">{plural(requests.length, "new request")}</h3>
          <ul className="mt-1 divide-y">
            {requests.map((request) => (
              <li key={request.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
                <div className="min-w-[12rem] flex-1">
                  <p className="break-words font-medium">{request.itemName}{request.quantity > 1 && ` × ${request.quantity}`}</p>
                  <p className="break-words text-sm text-muted-foreground">{request.customerName}{request.phone && `, ${request.phone}`}</p>
                  {request.note && <p className="mt-1 whitespace-pre-wrap break-words text-sm">{request.note}</p>}
                  {request.link && <a href={request.link} target="_blank" rel="noopener noreferrer nofollow" className="mt-1 block break-all text-sm text-[color:var(--in)] underline underline-offset-4">{request.link}</a>}
                </div>
                <div className="flex gap-2">
                  <Button variant="ghost" className="h-11" aria-label={`Remove request for ${request.itemName}`} onClick={() => onRemove(request)}>Remove</Button>
                  <Button className="h-11" aria-label={`Add ${request.itemName} to the trip`} onClick={() => onAccept(request)}>Add to trip</Button>
                </div>
              </li>
            ))}
          </ul>
          {requests.length > 1 && <Button variant="ghost" className="-ml-4 h-11 text-[color:var(--out)]" onClick={onRemoveAll}>Remove all requests</Button>}
        </section>
      )}

      <section aria-labelledby="order-link" className="max-w-xl">
        <h3 id="order-link" className="text-lg font-semibold">{form ? (form.isOpen ? "Your order link is open" : "Your order link is closed") : "Let customers send their orders"}</h3>
        <p className="mt-1 text-muted-foreground">
          {form
            ? form.isOpen ? "Share it in your WhatsApp status or groups. Requests appear on this page for you to add or remove." : "People who open it see that you are not taking orders."
            : "Get a link where customers fill in what they want. They need no account, and they can’t see your other orders."}
        </p>
        {form?.isOpen && (
          <div className="mt-4 flex gap-2">
            <Input id="order-url" aria-label="Order link" readOnly className="h-11 min-w-0" value={url} onFocus={(e) => e.target.select()} />
            <Button className="h-11 shrink-0" onClick={copy}>{copied ? "Copied" : "Copy link"}</Button>
          </div>
        )}
        <div className="mt-5 space-y-4">
          <TextField id="order-seller" label="Your name or shop" maxLength={100} value={seller} onChange={setSeller} />
          <div>
            <Label htmlFor="order-note">Message for customers</Label>
            <Textarea id="order-note" className="mt-1" rows={3} maxLength={500} placeholder="Example: orders close on 12 March, no liquids" value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
          <div className="flex flex-wrap gap-2">
            {!form && <Button className="h-11" onClick={() => onSave(input(true), "Order link created")}>Create order link</Button>}
            {form && <Button variant={changed ? "default" : "outline"} className="h-11" disabled={!changed} onClick={() => onSave(input(form.isOpen), "Order link saved")}>Save changes</Button>}
            {form && <Button variant="outline" className="h-11" onClick={() => onSave(input(!form.isOpen), form.isOpen ? "Order link closed" : "Order link opened")}>{form.isOpen ? "Close orders" : "Open orders again"}</Button>}
            {form && <Button variant="ghost" className="h-11" onClick={() => onReplace(input(true))}>Create a new link</Button>}
          </div>
        </div>
      </section>
    </div>
  )
}
