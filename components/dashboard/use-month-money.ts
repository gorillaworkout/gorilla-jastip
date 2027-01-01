"use client"

import { useEffect, useState } from "react"
import { collection, onSnapshot, query, where } from "firebase/firestore"
import { localToday } from "@/components/uangkuh/shared"
import { useAuth } from "@/contexts/auth-context"
import { db } from "@/lib/firebase"

export function useMonthMoney(): { income: number; expense: number } | null {
  const { user } = useAuth()
  const [totals, setTotals] = useState<{ income: number; expense: number } | null>(null)
  useEffect(() => {
    if (!user || !db) return
    const month = localToday().slice(0, 7)
    return onSnapshot(
      query(collection(db, "financeUsers", user.id, "transactions"), where("date", ">=", `${month}-01`), where("date", "<=", `${month}-31`)),
      (snapshot) => {
        const next = { income: 0, expense: 0 }
        for (const item of snapshot.docs) {
          const { kind, amount } = item.data()
          if (kind === "income" || kind === "expense") next[kind as "income" | "expense"] += Number(amount) || 0
        }
        setTotals(next)
      },
      (error) => console.error("Could not load this month’s money:", error),
    )
  }, [user])
  return totals
}
