"use client"

import { useMemo } from "react"
import { useJastip } from "@/components/trips/use-jastip"
import { Button } from "@/components/ui/button"
import { tripSummary } from "@/lib/trip-money"
import { formatDate, money } from "./shared"
import type { JastipRecord } from "./use-plans"

const MAX_TRIPS = 5

export interface PeriodProfit {
  id: string
  name: string
  endDate: string
  netProfit: number
  unpaid: number
}

interface JastipProfitProps {
  records: JastipRecord[]
  today: string
  onRecord: (period: PeriodProfit) => void
  onSkip: (period: PeriodProfit) => void
}

export function JastipProfit({ records, today, onRecord, onSkip }: JastipProfitProps) {
  const { trips, products, payments, expenses, loading, failed } = useJastip()

  const profits = useMemo(() => {
    const handled = new Set(records.map((r) => r.id))
    return trips
      .filter((trip) => trip.endDate < today && !handled.has(trip.id))
      .sort((a, b) => b.endDate.localeCompare(a.endDate))
      .map((trip): PeriodProfit => {
        const own = <T extends { tripId: string }>(list: T[]) => list.filter((item) => item.tripId === trip.id)
        const summary = tripSummary({ products: own(products), payments: own(payments), expenses: own(expenses) })
        return { id: trip.id, name: trip.name, endDate: trip.endDate, netProfit: Math.round(summary.netProfit), unpaid: Math.round(summary.unpaid) }
      })
      .filter((trip) => trip.netProfit !== 0)
      .slice(0, MAX_TRIPS)
  }, [trips, products, payments, expenses, records, today])

  if (failed) return <p className="py-3 text-muted-foreground">Couldn’t load your trips. Check your connection, then reopen this page.</p>
  if (loading) return <p className="py-3 text-muted-foreground">Calculating trip profit…</p>
  if (!profits.length) return <p className="py-3 text-muted-foreground">Nothing yet. Profit shows up here the day after a trip ends.</p>

  return (
    <ul className="divide-y">
      {profits.map((p) => (
        <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
          <span className="min-w-[10rem] flex-1">
            <span className="block break-words font-medium">{p.name}</span>
            <span className="block text-sm text-muted-foreground">
              Ended {formatDate(p.endDate)}, {p.netProfit < 0 ? "loss" : "profit"} <span className={`font-semibold ${p.netProfit < 0 ? "text-[color:var(--out)]" : "text-[color:var(--in)]"}`}>{money(Math.abs(p.netProfit))}</span>
            </span>
            {p.unpaid > 0 && <span className="block text-sm text-[color:var(--near)]">{money(p.unpaid)} not yet paid by customers</span>}
          </span>
          <span className="flex gap-2">
            <Button variant="ghost" className="h-11" aria-label={`Skip ${p.name}`} onClick={() => onSkip(p)}>Skip</Button>
            <Button className="h-11" aria-label={`Record ${p.name}`} onClick={() => onRecord(p)}>Record</Button>
          </span>
        </li>
      ))}
    </ul>
  )
}
