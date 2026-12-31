"use client"

import { useEffect, useState } from "react"
import { collection, getDocs, query, where } from "firebase/firestore"
import { Button } from "@/components/ui/button"
import { ExpensesService } from "@/lib/expenses-service"
import { db } from "@/lib/firebase"
import { computePeriodSummary } from "@/lib/period-summary"
import { PeriodsService } from "@/lib/periods-service"
import type { PeriodItem } from "@/lib/types"
import { formatDate, money } from "./shared"
import type { JastipRecord } from "./use-plans"

const MAX_PERIODS = 5

export interface PeriodProfit {
  id: string
  name: string
  endDate: string
  netProfit: number
  unpaid: number
}

const isoDate = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)

async function loadProfits(handled: Set<string>, today: string): Promise<PeriodProfit[]> {
  const store = db
  if (!store) return []
  const ended = (await PeriodsService.getPeriods())
    .filter((p) => isoDate(p.endDate) < today && !handled.has(p.id))
    .sort((a, b) => b.endDate.getTime() - a.endDate.getTime())
    .slice(0, MAX_PERIODS)
  const profits = await Promise.all(ended.map(async (p) => {
    const [snapshot, expenses] = await Promise.all([
      getDocs(query(collection(store, "periodItems"), where("periodId", "==", p.id))),
      ExpensesService.getTotalExpensesByPeriod(p.id),
    ])
    const items = snapshot.docs.map((d) => {
      const data = d.data()
      return { ...data, costInIDR: data.costInIDR || data.itemPrice * data.exchangeRate } as PeriodItem
    })
    const summary = computePeriodSummary(items, expenses)
    return { id: p.id, name: p.name, endDate: isoDate(p.endDate), netProfit: Math.round(summary.netProfit), unpaid: summary.totalUnpaid }
  }))
  return profits.filter((p) => p.netProfit !== 0)
}

interface JastipProfitProps {
  records: JastipRecord[]
  today: string
  onRecord: (period: PeriodProfit) => void
  onSkip: (period: PeriodProfit) => void
}

export function JastipProfit({ records, today, onRecord, onSkip }: JastipProfitProps) {
  const [profits, setProfits] = useState<PeriodProfit[] | null>(null)
  const [failed, setFailed] = useState(false)
  const handledKey = records.map((r) => r.id).sort().join("|")

  useEffect(() => {
    let active = true
    loadProfits(new Set(handledKey.split("|")), today)
      .then((result) => { if (active) { setProfits(result); setFailed(false) } })
      .catch((error) => { console.error("Uangkuh period profit failed:", error); if (active) setFailed(true) })
    return () => { active = false }
  }, [handledKey, today])

  const handled = new Set(records.map((r) => r.id))
  const visible = profits?.filter((p) => !handled.has(p.id))

  if (failed) return <p className="py-3 text-muted-foreground">Couldn’t load the periods. Check your connection, then reopen this page.</p>
  if (!visible) return <p className="py-3 text-muted-foreground">Calculating period profit…</p>
  if (!visible.length) return <p className="py-3 text-muted-foreground">Nothing yet. Profit shows up here once a period’s end date has passed.</p>

  return (
    <ul className="divide-y">
      {visible.map((p) => (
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
