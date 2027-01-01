"use client"

import { useCallback, useEffect, useState } from "react"
import { collection, doc, onSnapshot, query, where, type Query } from "firebase/firestore"
import { useAuth } from "@/contexts/auth-context"
import { useToast } from "@/hooks/use-toast"
import { db } from "@/lib/firebase"
import { billSettingsDoc, toBillSettings, toCustomer, toExpense, toPayment, toProduct, toTrip, watchOrderForm, type BillSettings, type Customer, type OrderForm, type OrderRequest } from "@/lib/jastip-data"
import { listIsReady } from "@/lib/list-ready"
import { customerKey, type Payment, type Product, type Trip, type TripExpense } from "@/lib/trip-money"
import { workspaceCollection } from "@/lib/workspace"

export interface Jastip {
  trips: Trip[]
  products: Product[]
  payments: Payment[]
  expenses: TripExpense[]
  customers: Customer[]
}

const EMPTY: Jastip = { trips: [], products: [], payments: [], expenses: [], customers: [] }

const SOURCES = {
  trips: ["periods", toTrip],
  products: ["periodItems", toProduct],
  payments: ["payments", toPayment],
  expenses: ["expenses", toExpense],
  customers: ["customers", toCustomer],
} as const

const LIST_NAMES = Object.keys(SOURCES) as (keyof Jastip)[]

// Langsung dari cache Firestore, jadi layar tetap berubah saat sinyal di toko hilang
export function useJastip() {
  const { user } = useAuth()
  const uid = user?.id
  const [data, setData] = useState<Jastip>(EMPTY)
  const [ready, setReady] = useState<Partial<Record<keyof Jastip, boolean>>>({})
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (!uid || !db) return
    setFailed(false)
    const latest: Partial<Record<keyof Jastip, { fromCache: boolean; empty: boolean }>> = {}
    let waited = false
    const check = (name: keyof Jastip) => {
      const seen = latest[name]
      if (seen && listIsReady(name, seen, { online: navigator.onLine, waited })) setReady((current) => (current[name] ? current : { ...current, [name]: true }))
    }
    const timer = setTimeout(() => { waited = true; LIST_NAMES.forEach(check) }, 4000)
    const stops = LIST_NAMES.map((name) => {
      const [source, map] = SOURCES[name]
      return onSnapshot(
        workspaceCollection(source),
        { includeMetadataChanges: true },
        (snapshot) => {
          setData((current) => ({ ...current, [name]: snapshot.docs.map((item) => map(item.id, item.data({ serverTimestamps: "estimate" }))) }))
          latest[name] = { fromCache: snapshot.metadata.fromCache, empty: snapshot.empty }
          check(name)
        },
        (error) => {
          console.error(`Could not load ${source}:`, error)
          setFailed(true)
        },
      )
    })
    return () => { clearTimeout(timer); stops.forEach((stop) => stop()) }
  }, [uid])

  return { ...data, loading: !LIST_NAMES.every((name) => ready[name]), failed }
}

export const phoneOf = (customers: Customer[], name: string) => customers.find((customer) => customerKey(customer.name) === customerKey(name))?.phone ?? ""

export function usePhotos(tripId: string): Record<string, string> {
  const { user } = useAuth()
  const [photos, setPhotos] = useState<Record<string, string>>({})
  useEffect(() => {
    if (!user || !db) return
    return onSnapshot(
      query(workspaceCollection("itemPhotos"), where("periodId", "==", tripId)),
      (snapshot) => setPhotos(Object.fromEntries(snapshot.docs.map((item) => [item.id, String(item.data().data ?? "")]))),
      (error) => console.error("Could not load photos:", error),
    )
  }, [user, tripId])
  return photos
}

export function useBillSettings(): BillSettings {
  const { user } = useAuth()
  const [settings, setSettings] = useState(() => toBillSettings())
  useEffect(() => {
    if (!user || !db) return
    return onSnapshot(billSettingsDoc(), (snapshot) => setSettings(toBillSettings(snapshot.data())), (error) => console.error("Could not load bill settings:", error))
  }, [user])
  return settings
}

export function useOrderForm(formId: string): { form: OrderForm | null; requests: OrderRequest[] } {
  const { user } = useAuth()
  const [form, setForm] = useState<OrderForm | null>(null)
  const [requests, setRequests] = useState<OrderRequest[]>([])
  useEffect(() => {
    if (!user || !db || !formId) return
    return watchOrderForm(formId, setForm, setRequests, (error) => console.error("Could not load the order link:", error))
  }, [user, formId])
  return { form, requests }
}

// Dialog langsung ditutup; hanya kegagalan yang perlu diberitahukan belakangan
export function useSaver() {
  const { toast } = useToast()
  return useCallback((saved: Promise<unknown>, message?: string) => {
    if (message) toast({ title: message })
    saved.catch((error) => {
      console.error("Could not save:", error)
      toast({ title: "Could not save", description: "Check your connection and try again.", variant: "destructive" })
    })
  }, [toast])
}
