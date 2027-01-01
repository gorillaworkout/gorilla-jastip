"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { ArrowLeft, MessageCircle } from "lucide-react"
import { AuthGuard } from "@/components/auth/auth-guard"
import { BillDialog, PaymentDialog } from "@/components/trips/customer-dialogs"
import { LoadState, TripsShell } from "@/components/trips/shell"
import { phoneOf, useBillSettings, useJastip, useSaver } from "@/components/trips/use-jastip"
import { Button } from "@/components/ui/button"
import theme from "@/components/uangkuh/uangkuh.module.css"
import { addPayment, saveBillSettings } from "@/lib/jastip-data"
import { plural } from "@/lib/plural"
import { tripLink } from "@/lib/trip-link"
import { formatMoney, unpaidBills, type UnpaidBill } from "@/lib/trip-money"

function UnpaidContent() {
  const save = useSaver()
  const jastip = useJastip()
  const settings = useBillSettings()
  const [panel, setPanel] = useState<{ type: "bill" | "payment"; bill: UnpaidBill } | null>(null)
  const people = useMemo(() => unpaidBills(jastip.trips, jastip.products, jastip.payments), [jastip.trips, jastip.products, jastip.payments])
  const total = people.reduce((sum, person) => sum + person.due, 0)
  const close = () => setPanel(null)

  return (
    <TripsShell title="Unpaid">
      <Link href="/trips" className="-ml-1 inline-flex min-h-9 items-center gap-1 rounded px-1 text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"><ArrowLeft aria-hidden className="h-4 w-4" />All trips</Link>
      {jastip.failed || jastip.loading ? <LoadState failed={jastip.failed} /> : (
        <>
          <h1 className={`${theme.display} mt-2 text-[1.75rem] leading-[1.2] sm:text-[2.5rem]`}>
            {people.length === 0 ? "Everyone has paid." : <><span className="text-[color:var(--near)]">{formatMoney(Math.round(total))}</span> still unpaid</>}
          </h1>
          {people.length > 0 && <p className="mt-1 text-muted-foreground">{plural(people.length, "customer")}, largest amount first.</p>}
          <ul className="mt-5 divide-y">
            {people.map((person) => (
              <li key={person.key} className="py-4">
                <div className="flex items-baseline justify-between gap-3">
                  <h2 className="min-w-0 break-words font-semibold">{person.name}</h2>
                  {person.bills.length > 1 && <span className="shrink-0 font-semibold">{formatMoney(Math.round(person.due))}</span>}
                </div>
                <ul>
                  {person.bills.map((bill) => (
                    <li key={bill.trip.id} className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
                      <Link href={tripLink(bill.trip.id)} className="min-w-[10rem] flex-1 rounded text-muted-foreground underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring">
                        {bill.trip.name} <strong className="font-semibold text-[color:var(--near)]">{formatMoney(Math.round(bill.customer.due))}</strong>
                      </Link>
                      <span className="flex gap-2">
                        <Button variant="outline" className="h-11" aria-label={`Record payment from ${person.name} for ${bill.trip.name}`} onClick={() => setPanel({ type: "payment", bill })}>Record payment</Button>
                        <Button className="h-11" aria-label={`Remind ${person.name} about ${bill.trip.name}`} onClick={() => setPanel({ type: "bill", bill })}><MessageCircle className="h-4 w-4" />Remind</Button>
                      </span>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </>
      )}
      {panel?.type === "bill" && <BillDialog initialKind="reminder" customer={panel.bill.customer} trip={panel.bill.trip.name} phone={phoneOf(jastip.customers, panel.bill.customer.name)} settings={settings} onSaveSettings={(next) => save(saveBillSettings(next))} onClose={close} />}
      {panel?.type === "payment" && <PaymentDialog customer={panel.bill.customer.name} due={panel.bill.customer.due} onClose={close} onSave={(input) => { save(addPayment({ ...input, tripId: panel.bill.trip.id, customerName: panel.bill.customer.name }).saved, "Payment recorded"); close() }} />}
    </TripsShell>
  )
}

export default function UnpaidPage() {
  return <AuthGuard><UnpaidContent /></AuthGuard>
}
