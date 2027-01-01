"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { doc, getDoc } from "firebase/firestore"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { TextField } from "@/components/uangkuh/form-dialog"
import { digits } from "@/components/uangkuh/shared"
import { uangkuhTheme } from "@/components/uangkuh/theme"
import theme from "@/components/uangkuh/uangkuh.module.css"
import { db } from "@/lib/firebase"
import { sendRequest, toOrderForm, type OrderForm } from "@/lib/jastip-data"
import { checkRequest, type RequestForm } from "@/lib/order-request"

const EMPTY: RequestForm = { customerName: "", phone: "", itemName: "", quantity: "1", link: "", note: "" }

export function OrderPage({ formId }: { formId: string }) {
  const [form, setForm] = useState<OrderForm | null>(null)
  const [state, setState] = useState<"loading" | "ready" | "missing" | "failed">("loading")
  const [values, setValues] = useState(EMPTY)
  const [error, setError] = useState("")
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState<string[]>([])
  const [finished, setFinished] = useState(false)

  useEffect(() => {
    if (!db) return setState("failed")
    let active = true
    getDoc(doc(db, "orderForms", formId))
      .then((snapshot) => {
        if (!active) return
        if (snapshot.exists()) setForm(toOrderForm(formId, snapshot.data()))
        setState(snapshot.exists() ? "ready" : "missing")
      })
      .catch((cause) => {
        console.error("Could not load the order form:", cause)
        if (active) setState("failed")
      })
    return () => { active = false }
  }, [formId])

  const set = (name: keyof RequestForm) => (value: string) => setValues((current) => ({ ...current, [name]: value }))

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    const { request, error: problem } = checkRequest(values)
    if (!request) return setError(problem)
    if (!navigator.onLine) return setError("You are offline. Connect to the internet, then send again.")
    setSending(true)
    setError("")
    try {
      await sendRequest(formId, request)
      setSent((list) => [...list, request.itemName])
      setValues({ ...EMPTY, customerName: values.customerName, phone: values.phone })
      setFinished(true)
    } catch (cause) {
      console.error("Could not send the request:", cause)
      const refused = (cause as { code?: string }).code === "permission-denied"
      setError(refused ? "This seller is not taking more orders right now. Message them on WhatsApp instead." : "Your request was not sent. Check your connection and try again.")
    } finally {
      setSending(false)
    }
  }

  const seller = form?.sellerName || "the seller"

  return (
    <main className={`${uangkuhTheme} min-h-[100dvh]`}>
      <div className="mx-auto max-w-lg px-4 pb-16 pt-10 sm:pt-16">
        {state === "loading" && <p role="status" className="text-muted-foreground">Loading the order form…</p>}
        {state === "failed" && <><p role="alert" className="text-lg font-semibold">The order form could not be loaded.</p><Button className="mt-4 h-11" onClick={() => window.location.reload()}>Try again</Button></>}
        {state === "missing" && <><h1 className="text-xl font-semibold">This order link no longer works.</h1><p className="mt-1 text-muted-foreground">Ask the seller for a new one.</p></>}
        {form && (
          <>
            {form.sellerName && <p className="break-words text-lg font-semibold text-[color:var(--in)]">{form.sellerName}</p>}
            <h1 className={`${theme.display} break-words text-[1.75rem] leading-[1.2] sm:text-[2.25rem]`}>{form.title}</h1>
            {form.note && <p className="mt-3 whitespace-pre-wrap break-words text-muted-foreground">{form.note}</p>}
            {!form.isOpen ? (
              <p className="mt-8 text-lg font-semibold">Orders are closed for this trip.</p>
            ) : finished ? (
              <section aria-live="polite" className="mt-8">
                <h2 className="text-lg font-semibold">Your request is sent.</h2>
                <ul className="mt-2 list-disc pl-5">{sent.map((item, i) => <li key={i} className="break-words">{item}</li>)}</ul>
                <p className="mt-3 text-muted-foreground">It is not final yet. {form.sellerName || "The seller"} checks the price and contacts you on WhatsApp.</p>
                <Button className="mt-5 h-12 px-6 text-base" onClick={() => setFinished(false)}>Order another product</Button>
              </section>
            ) : (
              <form onSubmit={submit} noValidate className="mt-8 space-y-4">
                <TextField id="request-item" label="What do you want?" maxLength={200} placeholder="Example: Anello backpack, black" value={values.itemName} onChange={set("itemName")} />
                <div className="grid grid-cols-[1fr_6rem] gap-3">
                  <TextField id="request-link" label="Link (optional)" maxLength={900} placeholder="https://" value={values.link} onChange={set("link")} />
                  <TextField id="request-quantity" label="Quantity" inputMode="numeric" maxLength={2} value={values.quantity} onChange={(value) => set("quantity")(digits(value))} />
                </div>
                <div>
                  <Label htmlFor="request-note">Size, color or other details</Label>
                  <Textarea id="request-note" className="mt-1" rows={3} maxLength={500} value={values.note} onChange={(event) => set("note")(event.target.value)} />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextField id="request-name" label="Your name" maxLength={100} value={values.customerName} onChange={set("customerName")} />
                  <TextField id="request-phone" label="WhatsApp number" type="tel" inputMode="tel" maxLength={30} placeholder="0812 3456 7890" value={values.phone} onChange={set("phone")} />
                </div>
                {error && <p role="alert" className="font-medium text-[color:var(--out)]">{error}</p>}
                <Button type="submit" className="h-12 w-full text-base" disabled={sending}>{sending ? "Sending…" : "Send request"}</Button>
                <p className="text-sm text-muted-foreground">Your details go to {seller} for this order only. You pay nothing here. <Link href="/privacy" className="underline underline-offset-4">Privacy</Link></p>
              </form>
            )}
          </>
        )}
      </div>
    </main>
  )
}
