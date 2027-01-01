export interface Trip {
  id: string
  name: string
  startDate: string // yyyy-MM-dd
  endDate: string
  isActive: boolean
  currency: CurrencyCode
  usualRate: number
  orderFormId: string
}

export interface Product {
  id: string
  tripId: string
  customerName: string
  itemName: string
  itemPrice: number // dalam mata uang trip
  exchangeRate: number
  extraCost: number // IDR: ongkir, pajak
  costInIDR: number
  sellingPrice: number
  isPaymentReceived: boolean // tanda lunas dari versi lama; pembayaran baru ada di Payment
  isBought: boolean
  shop: string
  notes: string
  createdAt: Date
}

export interface Payment {
  id: string
  tripId: string
  customerName: string
  amount: number
  date: string
  note: string
}

export interface TripExpense {
  id: string
  tripId: string
  date: string
  itemName: string
  expensePrice: number
  exchangeRate: number // 1 berarti dicatat langsung dalam rupiah
  totalInIDR: number
  category: string
  notes: string
}

// `typical` dipakai untuk menebak arti titik pada kurs dan mengingatkan salah ketik
export const CURRENCIES = {
  JPY: { name: "Japanese yen", decimals: 0, typical: 110 },
  KRW: { name: "South Korean won", decimals: 0, typical: 12 },
  CNY: { name: "Chinese yuan", decimals: 2, typical: 2300 },
  THB: { name: "Thai baht", decimals: 2, typical: 500 },
  SGD: { name: "Singapore dollar", decimals: 2, typical: 12700 },
  MYR: { name: "Malaysian ringgit", decimals: 2, typical: 3900 },
  TWD: { name: "Taiwan dollar", decimals: 0, typical: 530 },
  HKD: { name: "Hong Kong dollar", decimals: 2, typical: 2100 },
  VND: { name: "Vietnamese dong", decimals: 0, typical: 0.64 },
  USD: { name: "US dollar", decimals: 2, typical: 16500 },
  EUR: { name: "Euro", decimals: 2, typical: 19000 },
  GBP: { name: "British pound", decimals: 2, typical: 22000 },
  AUD: { name: "Australian dollar", decimals: 2, typical: 10800 },
  SAR: { name: "Saudi riyal", decimals: 2, typical: 4400 },
  AED: { name: "UAE dirham", decimals: 2, typical: 4500 },
  TRY: { name: "Turkish lira", decimals: 2, typical: 390 },
  IDR: { name: "Indonesian rupiah", decimals: 0, typical: 1 },
} as const

export type CurrencyCode = keyof typeof CURRENCIES

export const isCurrency = (code: unknown): code is CurrencyCode => typeof code === "string" && Object.hasOwn(CURRENCIES, code)

export const formatMoney = (amount: number, code: CurrencyCode = "IDR") =>
  new Intl.NumberFormat("id-ID", { style: "currency", currency: code, currencyDisplay: code === "IDR" ? "symbol" : "code", minimumFractionDigits: 0, maximumFractionDigits: CURRENCIES[code].decimals }).format(amount)

const positive = (value: number) => (Number.isFinite(value) && value > 0 ? value : 0)

// Titik atau koma terakhir dianggap desimal jika diikuti selain tiga angka
const readings = (text: string) => {
  const clean = text.replace(/[^\d.,-]/g, "")
  if (clean.includes("-")) return { grouped: 0, decimal: 0, ambiguous: false }
  const last = Math.max(clean.lastIndexOf("."), clean.lastIndexOf(","))
  const grouped = Number(clean.replace(/[.,]/g, ""))
  if (last < 0) return { grouped, decimal: grouped, ambiguous: false }
  const fraction = clean.slice(last + 1)
  const separators = clean.match(/[.,]/g) ?? []
  const mixed = new Set(separators).size > 1
  const decimal = Number(`${clean.slice(0, last).replace(/[.,]/g, "") || "0"}.${fraction}`)
  if (separators.length > 1 && !mixed) return { grouped, decimal: grouped, ambiguous: false }
  return { grouped, decimal, ambiguous: fraction.length === 3 && !mixed }
}

export function parseAmount(text: string, code: CurrencyCode): number {
  const { grouped, decimal, ambiguous } = readings(text)
  // "0.500" pasti setengah, bukan lima ratus
  const value = ambiguous && !/^\D*0[.,]/.test(text) ? grouped : decimal
  return positive(CURRENCIES[code].decimals === 0 ? Math.round(value) : value)
}

const distance = (value: number, code: CurrencyCode) => (value > 0 ? Math.abs(Math.log(value / CURRENCIES[code].typical)) : Infinity)

export function parseRate(text: string, code: CurrencyCode): number {
  const { grouped, decimal, ambiguous } = readings(text)
  if (!ambiguous) return positive(decimal)
  return positive(distance(grouped, code) < distance(decimal, code) ? grouped : decimal)
}

export const isUnusualRate = (rate: number, code: CurrencyCode) => rate > 0 && distance(rate, code) > Math.log(3)

export const amountText = (value: number, code: CurrencyCode) =>
  value ? new Intl.NumberFormat("id-ID", { maximumFractionDigits: CURRENCIES[code].decimals }).format(value) : ""

export const rateText = (value: number) => (value ? new Intl.NumberFormat("id-ID", { maximumFractionDigits: 6, useGrouping: value >= 10000 }).format(value) : "")

export const productCost = (price: number, rate: number, extraCost = 0) => price * rate + extraCost

export function suggestPrice(cost: number, marginPercent: number): number {
  if (cost <= 0 || marginPercent < 0 || marginPercent >= 100) return 0
  // Dibulatkan dulu supaya sisa hitungan desimal tidak menaikkan harga seribu
  return Math.ceil(Math.round(cost / (1 - marginPercent / 100)) / 1000) * 1000
}

export const customerKey = (name: string) => name.trim().replace(/\s+/g, " ").toLowerCase()

export interface CustomerBalance {
  key: string
  name: string
  products: Product[]
  payments: Payment[]
  total: number
  paid: number
  due: number
  credit: number
}

export function customerBalances(products: Product[], payments: Payment[]): CustomerBalance[] {
  const byKey = new Map<string, CustomerBalance>()
  const entry = (name: string) => {
    const key = customerKey(name)
    if (!byKey.has(key)) byKey.set(key, { key, name: name.trim(), products: [], payments: [], total: 0, paid: 0, due: 0, credit: 0 })
    return byKey.get(key)!
  }
  for (const product of products) {
    const customer = entry(product.customerName)
    customer.products.push(product)
    customer.total += product.sellingPrice
    if (product.isPaymentReceived) customer.paid += product.sellingPrice
  }
  for (const payment of payments) {
    const customer = entry(payment.customerName)
    customer.payments.push(payment)
    customer.paid += payment.amount
  }
  for (const customer of byKey.values()) {
    customer.due = Math.max(0, customer.total - customer.paid)
    customer.credit = Math.max(0, customer.paid - customer.total)
  }
  return [...byKey.values()]
}

export interface TripRecords {
  products: Product[]
  payments: Payment[]
  expenses: Pick<TripExpense, "totalInIDR">[]
}

export function tripSummary({ products, payments, expenses }: TripRecords) {
  const sum = (values: number[]) => values.reduce((total, value) => total + value, 0)
  const sales = sum(products.map((p) => p.sellingPrice))
  const cost = sum(products.map((p) => p.costInIDR))
  const spent = sum(expenses.map((e) => e.totalInIDR))
  const customers = customerBalances(products, payments)
  return {
    products: products.length,
    toBuy: products.filter((p) => !p.isBought).length,
    unpriced: products.filter((p) => p.sellingPrice <= 0).length,
    sales,
    cost,
    grossProfit: sales - cost,
    margin: sales > 0 ? ((sales - cost) / sales) * 100 : 0,
    expenses: spent,
    netProfit: sales - cost - spent,
    received: sum(customers.map((c) => c.paid)),
    unpaid: sum(customers.map((c) => c.due)),
  }
}

export type TripSummary = ReturnType<typeof tripSummary>

// Modal trip = biaya perjalanan; kembali kalau untung produk sudah menutupnya
export function tripPayback({ grossProfit, expenses, margin, cost, received }: Pick<TripSummary, "grossProfit" | "expenses" | "margin" | "cost" | "received">) {
  if (expenses <= 0) return null
  const left = Math.max(0, expenses - grossProfit)
  const capital = cost + expenses
  return {
    percent: Math.max(0, Math.floor((grossProfit / expenses) * 100)),
    left,
    extra: Math.max(0, grossProfit - expenses),
    salesNeeded: left > 0 && margin > 0 ? Math.ceil(left / (margin / 100) / 1000) * 1000 : 0,
    capital,
    capitalLeft: Math.max(0, capital - received),
  }
}

export function expensesByCategory(expenses: Pick<TripExpense, "category" | "totalInIDR">[]): [string, number][] {
  const totals = new Map<string, number>()
  for (const { category, totalInIDR } of expenses) totals.set(category, (totals.get(category) ?? 0) + totalInIDR)
  return [...totals].sort((a, b) => b[1] - a[1])
}

export function currentTrip<T extends Pick<Trip, "startDate" | "isActive">>(trips: T[]): T | undefined {
  return trips.find((trip) => trip.isActive) ?? [...trips].sort((a, b) => b.startDate.localeCompare(a.startDate))[0]
}

export function whatsappNumber(phone: string): string {
  const digits = phone.replace(/\D/g, "")
  if (digits.length < 8) return ""
  if (phone.trim().startsWith("+") || digits.startsWith("62")) return digits
  if (digits.startsWith("0")) return `62${digits.slice(1)}`
  return digits.startsWith("8") ? `62${digits}` : digits
}

export const whatsappLink = (phone: string, text: string) => `https://wa.me/${whatsappNumber(phone)}?text=${encodeURIComponent(text)}`

export interface UnpaidBill { trip: Trip; customer: CustomerBalance }
export interface UnpaidPerson { key: string; name: string; due: number; bills: UnpaidBill[] }

export function unpaidBills(trips: Trip[], products: Product[], payments: Payment[]): UnpaidPerson[] {
  const people = new Map<string, UnpaidPerson>()
  for (const trip of [...trips].sort((a, b) => a.startDate.localeCompare(b.startDate))) {
    const balances = customerBalances(products.filter((p) => p.tripId === trip.id), payments.filter((p) => p.tripId === trip.id))
    for (const customer of balances) {
      if (customer.due <= 0) continue
      const person = people.get(customer.key) ?? { key: customer.key, name: customer.name, due: 0, bills: [] }
      person.due += customer.due
      person.bills.push({ trip, customer })
      people.set(customer.key, person)
    }
  }
  return [...people.values()].sort((a, b) => b.due - a.due)
}
