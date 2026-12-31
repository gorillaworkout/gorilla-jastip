"use client"

import { useEffect, useState } from "react"
import { collection, onSnapshot } from "firebase/firestore"
import { db } from "@/lib/firebase"
import type { Budget, Debt, Goal, Recurring, WalletBase } from "./plans"

export interface JastipRecord {
  id: string
  status: "recorded" | "skipped"
}

export interface Plans {
  budgets: Budget[]
  wallets: WalletBase[]
  recurring: Recurring[]
  goals: Goal[]
  debts: Debt[]
  jastip: JastipRecord[]
}

const EMPTY: Plans = { budgets: [], wallets: [], recurring: [], goals: [], debts: [], jastip: [] }

export function usePlans(uid: string | undefined) {
  const [plans, setPlans] = useState<Plans>(EMPTY)
  // Mencegah tagihan atau periode yang sudah ditangani sempat muncul lagi saat halaman dibuka
  const [loaded, setLoaded] = useState<Partial<Record<keyof Plans, boolean>>>({})

  useEffect(() => {
    if (!uid || !db) return
    const store = db
    const unsubscribes = (Object.keys(EMPTY) as (keyof Plans)[]).map((name) =>
      onSnapshot(
        collection(store, "financeUsers", uid, name),
        (snapshot) => {
          setPlans((current) => ({ ...current, [name]: snapshot.docs.map((d) => ({ ...d.data(), id: d.id })) }))
          setLoaded((current) => ({ ...current, [name]: true }))
        },
        (error) => console.error(`Uangkuh ${name} listener failed:`, error),
      ),
    )
    return () => unsubscribes.forEach((unsubscribe) => unsubscribe())
  }, [uid])

  return { plans, loaded }
}
