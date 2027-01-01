"use client"

import { useEffect, useMemo, useState } from "react"
import { collection, onSnapshot, query, where } from "firebase/firestore"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { db } from "@/lib/firebase"
import { Meter } from "./meter"
import { MonthHistory } from "./month-history"
import { RollingMoney } from "./rolling-money"
import { categoryLabel, localToday, money, type Transaction } from "./shared"
import styles from "./uangkuh.module.css"
import { yearReport } from "./year-report"

// Dibaca per tahun, karena halaman utama hanya memuat transaksi terbaru
function useYear(uid: string | undefined, year: string) {
  const [loaded, setLoaded] = useState<{ year: string; transactions: Transaction[] } | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    if (!uid || !db) return
    setFailed(false)
    return onSnapshot(
      query(collection(db, "financeUsers", uid, "transactions"), where("date", ">=", `${year}-01-01`), where("date", "<=", `${year}-12-31`)),
      (snapshot) => setLoaded({ year, transactions: snapshot.docs.map((item) => item.data() as Transaction) }),
      (error) => { console.error("Uangkuh year listener failed:", error); setFailed(true) },
    )
  }, [uid, year])
  return { transactions: loaded?.year === year ? loaded.transactions : null, failed }
}

export function YearView({ uid, onSelectMonth }: { uid: string | undefined; onSelectMonth: (month: string) => void }) {
  const thisYear = localToday().slice(0, 4)
  const [year, setYear] = useState(thisYear)
  const { transactions, failed } = useYear(uid, year)
  const report = useMemo(() => (transactions ? yearReport(transactions, year) : null), [transactions, year])
  const left = report ? report.income - report.expense : 0

  return (
    <div className="mx-auto max-w-6xl px-4 pb-8 pt-3 sm:px-8">
      <div className="-ml-3 flex items-center">
        <Button variant="ghost" size="icon" className="h-11 w-11" aria-label="Previous year" onClick={() => setYear((y) => String(Number(y) - 1))}><ChevronLeft className="h-5 w-5" /></Button>
        <span aria-live="polite" className="min-w-[4rem] text-center font-semibold">{year}</span>
        <Button variant="ghost" size="icon" className="h-11 w-11" aria-label="Next year" disabled={year >= thisYear} onClick={() => setYear((y) => String(Number(y) + 1))}><ChevronRight className="h-5 w-5" /></Button>
      </div>
      {failed ? (
        <p role="alert" className="py-10">Couldn’t load {year}. Check your connection, then reopen this page.</p>
      ) : !report ? (
        <p role="status" className="py-10 text-muted-foreground">Adding up {year}…</p>
      ) : report.income === 0 && report.expense === 0 ? (
        <p className="py-10 text-muted-foreground">No money in or out recorded in {year}.</p>
      ) : (
        <>
          <h1 className={`${styles.display} mt-6 text-[1.75rem] leading-[1.2] sm:text-[3rem]`}>
            <span className="block"><span className="text-[color:var(--in)]"><RollingMoney value={report.income} /></span> in,</span>
            <span className="block"><span className="text-[color:var(--out)]"><RollingMoney value={report.expense} /></span> out.</span>
          </h1>
          <p className="mt-3 text-muted-foreground">
            {left >= 0 ? "Left" : "Short"} in {year}: <strong className="font-semibold text-foreground">{money(Math.abs(left))}</strong>. You spend {money(report.monthlyExpense)} in an average month.
          </p>
          <div className="mt-10 grid gap-x-16 gap-y-12 lg:grid-cols-2">
            <MonthHistory title="Month by month" months={report.months} selected="" onSelect={onSelectMonth} />
            <section aria-labelledby="year-categories">
              <h2 id="year-categories" className="text-lg font-semibold">Where it went</h2>
              <ul className="mt-3 space-y-4">
                {report.categories.map(([name, amount]) => (
                  <li key={name}>
                    <p className="mb-1.5 flex justify-between gap-3"><span className="min-w-0 break-words">{categoryLabel(name)}</span><span className="shrink-0"><strong className="font-semibold">{money(amount)}</strong> <span className="text-sm text-muted-foreground">{Math.round((amount / report.expense) * 100)}%</span></span></p>
                    <Meter ratio={amount / report.categories[0][1]} color="var(--out)" />
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </>
      )}
    </div>
  )
}
