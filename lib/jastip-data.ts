import { collection, deleteDoc, doc, getDocs, increment, onSnapshot, query, serverTimestamp, setDoc, updateDoc, where, writeBatch, type DocumentReference } from "firebase/firestore"
import { auth, db } from "./firebase"
import { customerKey, isCurrency, productCost, type CurrencyCode, type Payment, type Product, type Trip, type TripExpense } from "./trip-money"
import { trackUsage } from "./usage"
import { workspaceCollection, workspaceDoc } from "./workspace"

type Raw = Record<string, any>

// Tanggal disimpan sebagai tengah malam UTC sejak versi lama, jadi dibaca dengan cara yang sama
const toDay = (value: any): string => (value?.toDate?.() ?? new Date()).toISOString().slice(0, 10)
const fromDay = (day: string) => new Date(day)
const text = (value: unknown) => (typeof value === "string" ? value : "")
const number = (value: unknown) => Number(value) || 0

export const toTrip = (id: string, data: Raw): Trip => ({
  id,
  name: text(data.name),
  startDate: toDay(data.startDate),
  endDate: toDay(data.endDate),
  isActive: Boolean(data.isActive),
  currency: isCurrency(data.currency) ? data.currency : "JPY",
  usualRate: number(data.usualRate),
  orderFormId: text(data.orderFormId),
})

export const toProduct = (id: string, data: Raw): Product => {
  const itemPrice = number(data.itemPrice)
  const exchangeRate = number(data.exchangeRate)
  const extraCost = number(data.extraCost)
  return {
    id,
    tripId: text(data.periodId),
    customerName: text(data.customerName),
    itemName: text(data.itemName) || "Item",
    itemPrice,
    exchangeRate,
    extraCost,
    costInIDR: number(data.costInIDR) || productCost(itemPrice, exchangeRate, extraCost),
    sellingPrice: number(data.sellingPrice),
    isPaymentReceived: Boolean(data.isPaymentReceived),
    isBought: data.isBought !== false,
    shop: text(data.shop),
    notes: text(data.notes),
    createdAt: data.createdAt?.toDate?.() ?? new Date(),
  }
}

export const toPayment = (id: string, data: Raw): Payment => ({
  id,
  tripId: text(data.periodId),
  customerName: text(data.customerName),
  amount: number(data.amount),
  date: text(data.date),
  note: text(data.note),
})

export const toExpense = (id: string, data: Raw): TripExpense => ({
  id,
  tripId: text(data.periodId),
  date: toDay(data.date),
  itemName: text(data.itemName),
  expensePrice: number(data.expensePrice),
  exchangeRate: number(data.exchangeRate),
  totalInIDR: number(data.totalInIDR ?? number(data.expensePrice) * number(data.exchangeRate)),
  category: text(data.category) || "Lainnya",
  notes: text(data.notes),
})

export interface Customer { name: string; phone: string }
export const toCustomer = (_id: string, data: Raw): Customer => ({ name: text(data.name), phone: text(data.phone) })

// Nama jadi ID supaya satu pelanggan tidak punya dua nomor
const customerDoc = (name: string) => workspaceDoc("customers", `c-${encodeURIComponent(customerKey(name))}`)

const uid = () => {
  const user = auth?.currentUser
  if (!user) throw new Error("You are not logged in. Log in first.")
  return user.uid
}

const LIMIT = 450

export async function deleteAll(refs: DocumentReference[]) {
  for (let i = 0; i < refs.length; i += LIMIT) {
    const batch = writeBatch(db!)
    for (const ref of refs.slice(i, i + LIMIT)) batch.delete(ref)
    await batch.commit()
  }
}

// Saat offline `saved` baru selesai setelah online lagi, jadi layar tidak menunggunya
export interface Saving { id: string; saved: Promise<void> }

export type TripInput = Pick<Trip, "name" | "startDate" | "endDate" | "currency" | "usualRate">

export function saveTrip(id: string | null, input: TripInput, trips: Pick<Trip, "id" | "isActive">[]): Saving {
  const owner = uid()
  const fields = { name: input.name.trim(), startDate: fromDay(input.startDate), endDate: fromDay(input.endDate), currency: input.currency, usualRate: input.usualRate, updatedAt: serverTimestamp() }
  if (id) return { id, saved: updateDoc(workspaceDoc("periods", id), fields) }
  const ref = doc(workspaceCollection("periods"))
  const batch = writeBatch(db!)
  for (const trip of trips) if (trip.isActive) batch.update(workspaceDoc("periods", trip.id), { isActive: false })
  batch.set(ref, { ...fields, isActive: true, createdBy: owner, createdAt: serverTimestamp() })
  return { id: ref.id, saved: batch.commit().then(() => trackUsage(owner)) }
}

export function setCurrentTrip(id: string, trips: Pick<Trip, "id" | "isActive">[]): Promise<void> {
  const batch = writeBatch(db!)
  for (const trip of trips) if (trip.isActive && trip.id !== id) batch.update(workspaceDoc("periods", trip.id), { isActive: false })
  batch.update(workspaceDoc("periods", id), { isActive: true })
  return batch.commit()
}

const formRequests = (formId: string) => collection(db!, "orderForms", formId, "requests")
const formDoc = (formId: string) => doc(collection(db!, "orderForms"), formId)

export async function deleteOrderForm(formId: string): Promise<void> {
  const requests = await getDocs(formRequests(formId))
  await deleteAll([...requests.docs.map((item) => item.ref), formDoc(formId)])
}

export async function deleteTrip(trip: Pick<Trip, "id" | "orderFormId">): Promise<void> {
  const owner = uid()
  const related = await Promise.all(
    (["periodItems", "expenses", "incomes", "payments", "itemPhotos"] as const).map((name) => getDocs(query(workspaceCollection(name), where("periodId", "==", trip.id)))),
  )
  if (trip.orderFormId) await deleteOrderForm(trip.orderFormId)
  // Trip terakhir, supaya bisa diulang kalau penghapusan terputus di tengah
  await deleteAll([...related.flatMap((snapshot) => snapshot.docs.map((item) => item.ref)), workspaceDoc("periods", trip.id)])
  trackUsage(owner)
}

export type ProductInput = Pick<Product, "customerName" | "itemName" | "itemPrice" | "exchangeRate" | "extraCost" | "sellingPrice" | "isBought" | "shop" | "notes">

const productFields = (tripId: string, input: ProductInput) => {
  const costInIDR = productCost(input.itemPrice, input.exchangeRate, input.extraCost)
  const profit = input.sellingPrice - costInIDR
  return {
    ...input,
    customerName: input.customerName.trim(),
    itemName: input.itemName.trim(),
    shop: input.shop.trim(),
    periodId: tripId,
    costInIDR,
    profit,
    margin: input.sellingPrice > 0 ? (profit / input.sellingPrice) * 100 : 0,
    updatedAt: serverTimestamp(),
  }
}

const newProduct = (owner: string) => ({ isPaymentReceived: false, createdBy: owner, createdAt: serverTimestamp() })

export function saveProduct(id: string | null, tripId: string, input: ProductInput): Saving {
  const owner = uid()
  const fields = productFields(tripId, input)
  if (id) return { id, saved: updateDoc(workspaceDoc("periodItems", id), fields) }
  const ref = doc(workspaceCollection("periodItems"))
  return { id: ref.id, saved: setDoc(ref, { ...fields, ...newProduct(owner) }).then(() => trackUsage(owner)) }
}

export const setBought = (id: string, isBought: boolean) => updateDoc(workspaceDoc("periodItems", id), { isBought, updatedAt: serverTimestamp() })

// Tanda lunas dari versi lama; pembayaran baru dicatat sebagai payment
export const markUnpaid = (id: string) => updateDoc(workspaceDoc("periodItems", id), { isPaymentReceived: false, updatedAt: serverTimestamp() })

export function deleteProduct(id: string): Promise<void> {
  const owner = uid()
  const batch = writeBatch(db!)
  batch.delete(workspaceDoc("periodItems", id))
  batch.delete(workspaceDoc("itemPhotos", id))
  return batch.commit().then(() => trackUsage(owner))
}

export const savePhoto = (productId: string, tripId: string, data: string) => setDoc(workspaceDoc("itemPhotos", productId), { periodId: tripId, data })
export const deletePhoto = (productId: string) => deleteDoc(workspaceDoc("itemPhotos", productId))

export function addPayment(input: Omit<Payment, "id">): Saving {
  const ref = doc(workspaceCollection("payments"))
  const { tripId, customerName, ...rest } = input
  return { id: ref.id, saved: setDoc(ref, { ...rest, customerName: customerName.trim(), periodId: tripId, createdBy: uid(), createdAt: serverTimestamp() }) }
}

export const deletePayment = (id: string) => deleteDoc(workspaceDoc("payments", id))

export type ExpenseInput = Omit<TripExpense, "id" | "tripId" | "totalInIDR">

export function saveExpense(id: string | null, tripId: string, input: ExpenseInput): Saving {
  const owner = uid()
  const fields = { ...input, itemName: input.itemName.trim(), date: fromDay(input.date), totalInIDR: input.expensePrice * input.exchangeRate, periodId: tripId, updatedAt: serverTimestamp() }
  if (id) return { id, saved: updateDoc(workspaceDoc("expenses", id), fields) }
  const ref = doc(workspaceCollection("expenses"))
  return { id: ref.id, saved: setDoc(ref, { ...fields, createdBy: owner, createdAt: serverTimestamp() }) }
}

export const deleteExpense = (id: string) => deleteDoc(workspaceDoc("expenses", id))

interface NamedRecords { products: Pick<Product, "id" | "customerName">[]; payments: Pick<Payment, "id" | "customerName">[] }

// Ganti nama berlaku di semua trip, karena pelanggan dikenali dari namanya
export async function saveCustomer(oldName: string, customer: Customer, records: NamedRecords): Promise<void> {
  const name = customer.name.trim()
  const key = customerKey(oldName)
  const updates: [DocumentReference, Raw][] = []
  if (name !== oldName.trim()) {
    for (const item of records.products) if (customerKey(item.customerName) === key) updates.push([workspaceDoc("periodItems", item.id), { customerName: name }])
    for (const item of records.payments) if (customerKey(item.customerName) === key) updates.push([workspaceDoc("payments", item.id), { customerName: name }])
  }
  const commits: Promise<void>[] = []
  for (let i = 0; i < Math.max(1, updates.length); i += LIMIT) {
    const batch = writeBatch(db!)
    for (const [ref, fields] of updates.slice(i, i + LIMIT)) batch.update(ref, fields)
    if (i === 0) {
      if (key !== customerKey(name)) batch.delete(customerDoc(oldName))
      batch.set(customerDoc(name), { name, phone: customer.phone.trim() })
    }
    commits.push(batch.commit())
  }
  await Promise.all(commits)
}

export interface BillSettings { sellerName: string; paymentInfo: string; language: "en" | "id" }
export const toBillSettings = (data: Raw = {}): BillSettings => ({ sellerName: text(data.sellerName), paymentInfo: text(data.paymentInfo), language: data.language === "id" ? "id" : "en" })
export const billSettingsDoc = () => workspaceDoc("settings", "bill")
export const saveBillSettings = (settings: BillSettings) => setDoc(billSettingsDoc(), settings)

export interface OrderForm { id: string; title: string; note: string; sellerName: string; isOpen: boolean; requestCount: number }
export const toOrderForm = (id: string, data: Raw): OrderForm => ({ id, title: text(data.title), note: text(data.note), sellerName: text(data.sellerName), isOpen: data.isOpen === true, requestCount: number(data.requestCount) })

export interface OrderRequest { id: string; customerName: string; phone: string; itemName: string; quantity: number; link: string; note: string; createdAt: Date }
export const toOrderRequest = (id: string, data: Raw): OrderRequest => ({
  id, customerName: text(data.customerName), phone: text(data.phone), itemName: text(data.itemName), quantity: number(data.quantity) || 1,
  link: /^https?:\/\//.test(text(data.link)) ? data.link : "", note: text(data.note), createdAt: data.createdAt?.toDate?.() ?? new Date(),
})

export type OrderFormInput = Pick<OrderForm, "title" | "note" | "sellerName" | "isOpen">

export function saveOrderForm(trip: Pick<Trip, "id" | "orderFormId">, input: OrderFormInput): Saving {
  if (trip.orderFormId) return { id: trip.orderFormId, saved: updateDoc(formDoc(trip.orderFormId), { ...input }) }
  const ref = doc(collection(db!, "orderForms"))
  const batch = writeBatch(db!)
  batch.set(ref, { ...input, ownerId: uid(), requestCount: 0, lastRequestId: "", createdAt: serverTimestamp() })
  batch.update(workspaceDoc("periods", trip.id), { orderFormId: ref.id })
  return { id: ref.id, saved: batch.commit() }
}

export function watchOrderForm(formId: string, onForm: (form: OrderForm | null) => void, onRequests: (requests: OrderRequest[]) => void, onError: (error: Error) => void): () => void {
  let stopRequests: (() => void) | undefined
  const stopForm = onSnapshot(formDoc(formId), { includeMetadataChanges: true }, (snapshot) => {
    onForm(snapshot.exists() ? toOrderForm(formId, snapshot.data()) : null)
    // Aturan database mencari pemilik di formulir, jadi permintaan baru bisa dibaca setelah formulirnya tersimpan di server
    if (stopRequests || !snapshot.exists() || snapshot.metadata.hasPendingWrites) return
    stopRequests = onSnapshot(formRequests(formId), (list) => onRequests(
      list.docs.map((item) => toOrderRequest(item.id, item.data({ serverTimestamps: "estimate" }))).sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime()),
    ), onError)
  }, onError)
  return () => { stopForm(); stopRequests?.() }
}

export function removeRequest(formId: string, requestId: string): Promise<void> {
  const batch = writeBatch(db!)
  batch.delete(doc(formRequests(formId), requestId))
  batch.update(formDoc(formId), { requestCount: increment(-1) })
  return batch.commit()
}

export function acceptRequest(trip: Pick<Trip, "id" | "orderFormId" | "usualRate">, request: OrderRequest, knownPhone: string): Promise<void> {
  const owner = uid()
  const batch = writeBatch(db!)
  // ID tetap, supaya dua perangkat yang menerima permintaan sama tidak membuat dua produk
  batch.set(workspaceDoc("periodItems", `request-${request.id}`), {
    ...productFields(trip.id, {
      customerName: request.customerName,
      itemName: request.quantity > 1 ? `${request.itemName} × ${request.quantity}` : request.itemName,
      itemPrice: 0, exchangeRate: trip.usualRate, extraCost: 0, sellingPrice: 0, isBought: false, shop: "",
      notes: [request.note, request.link].filter(Boolean).join("\n"),
    }),
    ...newProduct(owner),
  })
  if (request.phone && !knownPhone) batch.set(customerDoc(request.customerName), { name: request.customerName.trim(), phone: request.phone })
  batch.delete(doc(formRequests(trip.orderFormId), request.id))
  batch.update(formDoc(trip.orderFormId), { requestCount: increment(-1) })
  return batch.commit().then(() => trackUsage(owner))
}

export type RequestInput = Omit<OrderRequest, "id" | "createdAt">

export function sendRequest(formId: string, input: RequestInput): Promise<void> {
  const ref = doc(formRequests(formId))
  const batch = writeBatch(db!)
  batch.set(ref, { ...input, createdAt: serverTimestamp() })
  batch.update(formDoc(formId), { requestCount: increment(1), lastRequestId: ref.id })
  return batch.commit()
}
