"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { ChoiceField, FormDialog, MoneyField, TextField } from "@/components/uangkuh/form-dialog"
import { localToday } from "@/components/uangkuh/shared"
import { uangkuhTheme } from "@/components/uangkuh/theme"
import { billText } from "@/lib/bill-text"
import type { BillSettings, Customer } from "@/lib/jastip-data"
import { customerKey, formatMoney, whatsappLink, whatsappNumber, type CustomerBalance, type Payment } from "@/lib/trip-money"

export function CustomerDialog({ name, phone, existing, onSave, onClose }: { name: string; phone: string; existing: string[]; onSave: (customer: Customer) => void; onClose: () => void }) {
  const [newName, setNewName] = useState(name)
  const [newPhone, setNewPhone] = useState(phone)
  const [error, setError] = useState("")
  const merges = customerKey(newName) !== customerKey(name) && existing.some((other) => customerKey(other) === customerKey(newName))

  const submit = () => {
    if (!newName.trim()) return setError("Enter the customer’s name.")
    if (newPhone.trim() && !whatsappNumber(newPhone)) return setError("Enter a full WhatsApp number, for example 0812 3456 7890.")
    onSave({ name: newName, phone: newPhone })
  }

  return (
    <FormDialog title="Edit customer" description="Applies to all your trips." error={error} submitLabel="Save customer" onSubmit={submit} onClose={onClose}>
      <TextField id="customer-name" label="Name" maxLength={100} value={newName} onChange={setNewName} />
      <TextField id="customer-phone" label="WhatsApp number" type="tel" inputMode="tel" maxLength={30} placeholder="0812 3456 7890" value={newPhone} onChange={setNewPhone} />
      {merges && <p className="text-sm text-[color:var(--near)]">You already have a customer called {newName.trim()}. Saving joins them into one, and this can’t be undone.</p>}
    </FormDialog>
  )
}

export function PaymentDialog({ customer, due, onSave, onClose }: { customer: string; due: number; onSave: (input: Pick<Payment, "amount" | "date" | "note">) => void; onClose: () => void }) {
  const [amount, setAmount] = useState(due ? String(Math.round(due)) : "")
  const [date, setDate] = useState(localToday())
  const [note, setNote] = useState("")
  const [error, setError] = useState("")
  const left = Math.round(due) - Number(amount)

  const submit = () => {
    if (!Number(amount)) return setError("The amount must be more than 0.")
    if (!date) return setError("Choose a date.")
    onSave({ amount: Number(amount), date, note: note.trim() })
  }

  return (
    <FormDialog title={`Payment from ${customer}`} description={due > 0 ? `${formatMoney(Math.round(due))} left to pay. Enter less for a deposit.` : "Nothing left to pay. You can still record a deposit."} error={error} submitLabel="Record payment" onSubmit={submit} onClose={onClose}>
      <MoneyField id="payment-amount" label="Amount received" value={amount} onChange={setAmount} />
      {Number(amount) > 0 && due > 0 && <p className="text-sm text-muted-foreground">{left > 0 ? `${formatMoney(left)} will still be open.` : left < 0 ? `${formatMoney(-left)} more than the bill.` : "This pays the bill in full."}</p>}
      <div className="grid grid-cols-2 gap-3">
        <TextField id="payment-date" label="Date" type="date" value={date} onChange={setDate} />
        <TextField id="payment-note" label="Note" maxLength={100} placeholder="Example: deposit" value={note} onChange={setNote} />
      </div>
    </FormDialog>
  )
}

interface BillDialogProps {
  customer: CustomerBalance
  trip: string
  phone: string
  settings: BillSettings
  initialKind?: "bill" | "reminder"
  onSaveSettings: (settings: BillSettings) => void
  onClose: () => void
}

export function BillDialog({ customer, trip, phone, settings, initialKind = "bill", onSaveSettings, onClose }: BillDialogProps) {
  const [kind, setKind] = useState<"bill" | "reminder">(customer.due > 0 ? initialKind : "bill")
  const [draft, setDraft] = useState(settings)
  const [edited, setEdited] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const message = edited ?? billText({
    kind, language: draft.language, customer: customer.name, trip,
    products: customer.products, total: customer.total, paid: customer.paid, due: customer.due,
    seller: draft.sellerName.trim(), paymentInfo: draft.paymentInfo,
  })
  const change = (next: Partial<BillSettings>) => { setDraft((current) => ({ ...current, ...next })); setEdited(null) }
  const keepSettings = () => {
    if (JSON.stringify(draft) !== JSON.stringify(settings)) onSaveSettings({ ...draft, sellerName: draft.sellerName.trim(), paymentInfo: draft.paymentInfo.trim() })
  }
  const copy = async () => {
    keepSettings()
    try {
      await navigator.clipboard.writeText(message)
      setCopied(true)
    } catch {
      document.querySelector<HTMLTextAreaElement>("#bill-message")?.select()
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className={`${uangkuhTheme} max-h-[92dvh] overflow-y-auto sm:max-w-md`}>
        <DialogHeader className="text-left">
          <DialogTitle className="text-xl">Message to {customer.name}</DialogTitle>
          <DialogDescription>{phone ? "Opens WhatsApp with this text. You press send there." : "No number saved yet, so WhatsApp asks who to send it to."}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <ChoiceField id="bill-kind" label="Message" value={kind} onChange={(value) => { setKind(value === "reminder" ? "reminder" : "bill"); setEdited(null) }} options={[{ value: "bill", label: "Full bill" }, ...(customer.due > 0 ? [{ value: "reminder", label: "Reminder" }] : [])]} />
            <ChoiceField id="bill-language" label="Language" value={draft.language} onChange={(value) => change({ language: value === "id" ? "id" : "en" })} options={[{ value: "en", label: "English" }, { value: "id", label: "Indonesian" }]} />
          </div>
          <div>
            <Label htmlFor="bill-message">Text</Label>
            <Textarea id="bill-message" className="mt-1 min-h-52" value={message} onChange={(e) => { setEdited(e.target.value); setCopied(false) }} />
          </div>
          <details className="rounded-md bg-[var(--raised)] px-3 py-2" open={!settings.sellerName && !settings.paymentInfo}>
            <summary className="min-h-8 cursor-pointer py-1 font-medium">Your name and payment details</summary>
            <div className="space-y-3 pb-2 pt-2">
              <TextField id="bill-seller" label="Your name or shop" maxLength={100} value={draft.sellerName} onChange={(value) => change({ sellerName: value })} />
              <div>
                <Label htmlFor="bill-payment">How customers pay you</Label>
                <Textarea id="bill-payment" className="mt-1" rows={2} maxLength={500} placeholder="Example: BCA transfer, account number and name" value={draft.paymentInfo} onChange={(e) => change({ paymentInfo: e.target.value })} />
              </div>
              <p className="text-sm text-muted-foreground">Saved for your next message. Shown only while money is still open.</p>
            </div>
          </details>
          <Button asChild className="h-12 w-full text-base"><a href={whatsappLink(phone, message)} target="_blank" rel="noopener noreferrer" onClick={keepSettings}>Open WhatsApp</a></Button>
          <Button type="button" variant="outline" className="h-11 w-full" onClick={copy}>{copied ? "Copied" : "Copy text"}</Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
