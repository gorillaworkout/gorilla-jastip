"use client"

import { useCallback, useEffect, useState } from "react"
import { collection, doc, onSnapshot, query, where, type Query } from "firebase/firestore"
import { useAuth } from "@/contexts/auth-context"
import { useToast } from "@/hooks/use-toast"
import { db } from "@/lib/firebase"
import { billSettingsDoc, toBillSettings, toCustomer, toExpense, toOrderForm, toOrderRequest, toPayment, toProduct, toTrip, type BillSettings, type Customer, type OrderForm, type OrderRequest } from "@/lib/jastip-data"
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
    const stops = LIST_NAMES.map((name) => {
      const [source, map] = SOURCES[name]
      return onSnapshot(
        workspaceCollection(source),
        { includeMetadataChanges: true },
        (snapshot) => {
          setData((current) => ({ ...current, [name]: snapshot.docs.map((item) => map(item.id, item.data({ serverTimestamps: "estimate" }))) }))
          // Cache kosong belum berarti datanya kosong; tunggu server kecuali sedang offline
          if (!snapshot.metadata.fromCache || !snapshot.empty || !navigator.onLine) setReady((current) => (current[name] ? current : { ...current, [name]: true }))
        },
        (error) => {
          console.error(`Could not load ${source}:`, error)
          setFailed(true)
        },
      )
    })
    return () => stops.forEach((stop) => stop())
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
    const report = (error: Error) => console.error("Could not load the order link:", error)
    const list: Query = collection(db, "orderForms", formId, "requests")
    const stopForm = onSnapshot(doc(db, "orderForms", formId), (snapshot) => setForm(snapshot.exists() ? toOrderForm(formId, snapshot.data()) : null), report)
    const stopRequests = onSnapshot(list, (snapshot) => setRequests(
      snapshot.docs.map((item) => toOrderRequest(item.id, item.data({ serverTimestamps: "estimate" }))).sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime()),
    ), report)
    return () => { stopForm(); stopRequests() }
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
