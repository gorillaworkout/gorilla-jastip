"use client"

import { useMemo } from "react"
import Link from "next/link"
import { ChevronRight, Plus } from "lucide-react"
import { AuthGuard } from "@/components/auth/auth-guard"
import { MoveDataCard } from "@/components/dashboard/move-data-card"
import { useMonthMoney } from "@/components/dashboard/use-month-money"
import { LoadState, TripsShell } from "@/components/trips/shell"
import { TripFigures } from "@/components/trips/trip-figures"
import { useJastip, useOrderForm } from "@/components/trips/use-jastip"
import { Button } from "@/components/ui/button"
import { formatDate, money } from "@/components/uangkuh/shared"
import { useAuth } from "@/contexts/auth-context"
import { plural } from "@/lib/plural"
import { tripLink } from "@/lib/trip-link"
import { currentTrip, formatMoney, tripSummary, unpaidBills } from "@/lib/trip-money"
import { trackUsage } from "@/lib/usage"

function Row({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <li>
      <Link href={href} className="-mx-2 flex min-h-14 items-center justify-between gap-3 rounded px-2 py-3 outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring">
        <span className="min-w-0 break-words">{children}</span>
        <ChevronRight aria-hidden className="h-5 w-5 shrink-0 text-muted-foreground" />
      </Link>
    </li>
  )
}

function DashboardContent() {
  const { user, chinaAccess } = useAuth()
  const isOwner = user?.role === "admin"
  const { trips, products, payments, expenses, loading, failed } = useJastip()
  const monthMoney = useMonthMoney()
  const trip = currentTrip(trips)
  const { requests } = useOrderForm(trip?.orderFormId ?? "")

  const summary = useMemo(() => {
    const own = <T extends { tripId: string }>(list: T[]) => list.filter((item) => item.tripId === trip?.id)
    return tripSummary({ products: own(products), payments: own(payments), expenses: own(expenses) })
  }, [trip?.id, products, payments, expenses])
  const people = useMemo(() => unpaidBills(trips, products, payments), [trips, products, payments])
  const due = people.reduce((sum, person) => sum + person.due, 0)

  return (
    <TripsShell title="Dashboard">
      <h1 className="sr-only">Dashboard</h1>
      {isOwner && <MoveDataCard onDone={() => { if (user) trackUsage(user.id) }} />}
      {failed || loading ? <LoadState failed={failed} /> : (
        <>
          {trip ? (
            <section aria-labelledby="current-trip">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <h2 id="current-trip" className="break-words text-xl font-semibold">{trip.name}</h2>
                  <p className="text-sm text-muted-foreground">{formatDate(trip.startDate, { day: "numeric", month: "short" })} to {formatDate(trip.endDate, { day: "numeric", month: "short", year: "numeric" })}, {plural(summary.products, "product")}</p>
                </div>
                <Button asChild className="h-11 px-5"><Link href={tripLink(trip.id)}>Open trip</Link></Button>
              </div>
              <TripFigures summary={summary} />
            </section>
          ) : (
            <section className="py-8">
              <p className="text-lg font-semibold">Start with your first trip.</p>
              <p className="mt-1 max-w-prose text-muted-foreground">Add what each customer ordered, and your profit appears right away.</p>
              <Button asChild className="mt-5 h-12 px-6 text-base"><Link href="/trips"><Plus className="h-5 w-5" />Create a trip</Link></Button>
            </section>
          )}

          <section aria-labelledby="next-steps" className="mt-10">
            <h2 id="next-steps" className="text-lg font-semibold">What’s next</h2>
            <ul className="mt-1 divide-y">
              {trip && requests.length > 0 && <Row href={tripLink(trip.id, "link")}>{plural(requests.length, "order request")} to check</Row>}
              {trip && summary.toBuy > 0 && <Row href={tripLink(trip.id, "shopping")}>{plural(summary.toBuy, "product")} to buy</Row>}
              {people.length > 0 && <Row href="/trips/unpaid">{plural(people.length, "customer")} still {people.length === 1 ? "owes" : "owe"} you <strong className="font-semibold text-[color:var(--near)]">{formatMoney(Math.round(due))}</strong></Row>}
              <Row href="/uangkuh">
                {monthMoney && (monthMoney.income > 0 || monthMoney.expense > 0)
                  ? <>Your own money this month: <strong className="font-semibold text-[color:var(--in)]">{money(monthMoney.income)}</strong> in, <strong className="font-semibold text-[color:var(--out)]">{money(monthMoney.expense)}</strong> out</>
                  : "Record your own spending in Uangkuh"}
              </Row>
              {chinaAccess && (
                <Row href="/cina">Open the China jastip workspace</Row>
              )}
            </ul>
          </section>
        </>
      )}
    </TripsShell>
  )
}

export default function DashboardPage() {
  return <AuthGuard><DashboardContent /></AuthGuard>
}
