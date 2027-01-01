"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ChevronRight, Plus } from "lucide-react"
import { AuthGuard } from "@/components/auth/auth-guard"
import { LoadState, TripsShell } from "@/components/trips/shell"
import { TripDialog } from "@/components/trips/trip-dialog"
import { useJastip, useSaver } from "@/components/trips/use-jastip"
import { Button } from "@/components/ui/button"
import { formatDate } from "@/components/uangkuh/shared"
import theme from "@/components/uangkuh/uangkuh.module.css"
import { saveTrip, type TripInput } from "@/lib/jastip-data"
import { plural } from "@/lib/plural"
import { tripLink } from "@/lib/trip-link"
import { formatMoney, tripSummary } from "@/lib/trip-money"

function TripsContent() {
  const router = useRouter()
  const save = useSaver()
  const jastip = useJastip()
  const [creating, setCreating] = useState(false)

  const rows = useMemo(() => [...jastip.trips]
    .sort((a, b) => Number(b.isActive) - Number(a.isActive) || b.startDate.localeCompare(a.startDate))
    .map((trip) => {
      const own = <T extends { tripId: string }>(list: T[]) => list.filter((item) => item.tripId === trip.id)
      return { trip, summary: tripSummary({ products: own(jastip.products), payments: own(jastip.payments), expenses: own(jastip.expenses) }) }
    }), [jastip.trips, jastip.products, jastip.payments, jastip.expenses])
  const unpaid = rows.reduce((total, row) => total + row.summary.unpaid, 0)

  // Simpan halaman trip selagi online, supaya bisa dibuka tanpa sinyal
  useEffect(() => {
    if (navigator.onLine) fetch("/trips/view").catch(() => {})
  }, [])

  const create = (input: TripInput) => {
    const { id, saved } = saveTrip(null, input, jastip.trips)
    save(saved, "Trip created")
    router.push(tripLink(id))
  }

  return (
    <TripsShell title="Trips">
      <div className="flex items-center justify-between gap-3">
        <h1 className={`${theme.display} text-[1.75rem] sm:text-[2.5rem]`}>Trips</h1>
        {rows.length > 0 && <Button className="h-11 px-5" onClick={() => setCreating(true)}><Plus className="h-4 w-4" />New trip</Button>}
      </div>

      {jastip.failed || jastip.loading ? <LoadState failed={jastip.failed} /> : rows.length === 0 ? (
        <div className="py-12">
          <p className="text-lg font-semibold">Start with your first trip.</p>
          <p className="mt-1 max-w-prose text-muted-foreground">Create a trip, add what each customer ordered, and your profit appears right away.</p>
          <Button className="mt-5 h-12 px-6 text-base" onClick={() => setCreating(true)}><Plus className="h-5 w-5" />Create a trip</Button>
        </div>
      ) : (
        <>
          {unpaid > 0 && (
            <Link href="/trips/unpaid" className="mt-5 flex min-h-14 items-center justify-between gap-3 rounded-md bg-[var(--raised)] px-4 py-3 outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring">
              <span>Customers still owe you <strong className="font-semibold text-[color:var(--near)]">{formatMoney(Math.round(unpaid))}</strong></span>
              <ChevronRight aria-hidden className="h-5 w-5 shrink-0" />
            </Link>
          )}
          <ul className="mt-4 divide-y">
            {rows.map(({ trip, summary }) => (
              <li key={trip.id}>
                <Link href={tripLink(trip.id)} className="-mx-2 flex items-center gap-4 rounded px-2 py-4 outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring">
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-x-2">
                      <span className="break-words text-lg font-semibold">{trip.name}</span>
                      {trip.isActive && <span className="rounded bg-[var(--in)] px-1.5 py-0.5 text-xs font-semibold text-[color:var(--on-bright)]">Current</span>}
                    </span>
                    <span className="block text-sm text-muted-foreground">{formatDate(trip.startDate, { day: "numeric", month: "short" })} to {formatDate(trip.endDate, { day: "numeric", month: "short", year: "numeric" })}, {plural(summary.products, "product")}{summary.toBuy > 0 && `, ${summary.toBuy} to buy`}</span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className={`block font-semibold ${summary.netProfit < 0 ? "text-[color:var(--out)]" : "text-[color:var(--in)]"}`}>{formatMoney(Math.round(summary.netProfit))}</span>
                    <span className="block text-sm text-muted-foreground">{summary.netProfit < 0 ? "loss" : "profit"}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
      {creating && <TripDialog editing={null} lastCurrency={rows[0]?.trip.currency} onSave={create} onClose={() => setCreating(false)} />}
    </TripsShell>
  )
}

export default function TripsPage() {
  return <AuthGuard><TripsContent /></AuthGuard>
}
