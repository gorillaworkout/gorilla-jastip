export type Kind = "income" | "expense" | "transfer"

export interface TransactionInput {
  kind: Kind
  amount: number
  date: string
  category: string
  note: string
  wallet?: string
  walletTo?: string
}

export interface Transaction extends TransactionInput {
  id: string
}

export interface Category {
  id: string
  name: string
  group: string
}

export const WALLETS = ["BCA", "Jenius", "Tunai", "E-Wallet"] as const

export const money = (value: number) =>
  new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(value)

export const digits = (value: string) => value.replace(/\D/g, "")

// Tanggal lokal (WIB): toISOString() memakai UTC, sehingga input lewat
// tengah malam WIB bisa mundur sehari.
export const localToday = () => {
  const now = new Date()
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}

// month: "yyyy-MM"
export const formatMonth = (month: string, options: Intl.DateTimeFormatOptions = { month: "long", year: "numeric" }) =>
  new Date(`${month}-01T00:00:00`).toLocaleDateString("id-ID", options)

export const shiftMonth = (month: string, by: number) => {
  const [year, m] = month.split("-").map(Number)
  const d = new Date(year, m - 1 + by, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`
}
