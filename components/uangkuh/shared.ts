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

// Menghubungkan transaksi ke rencana yang membuatnya
export interface TransactionLinks {
  recurringId?: string
  recurringMonth?: string
  goalId?: string
  debtId?: string
  periodId?: string
}

export interface Transaction extends TransactionInput, TransactionLinks {
  id: string
}

export interface Category {
  id: string
  name: string
  group: string
}

export const WALLETS = ["BCA", "Jenius", "Tunai", "E-Wallet"] as const

// Kategori bawaan dan dompet tunai tersimpan dengan nama Indonesia di transaksi lama,
// jadi yang diterjemahkan hanya tampilannya.
const CATEGORY_LABELS: Record<string, string> = {
  Keluarga: "Family",
  Kendaraan: "Transport",
  Makan: "Food",
  "Kesehatan & Proteksi": "Health & Insurance",
  Tabungan: "Savings",
  Belanja: "Shopping",
  Tagihan: "Bills",
  Pendapatan: "Income",
  Lainnya: "Other",
}

export const categoryLabel = (name: string) => CATEGORY_LABELS[name] ?? name

export const walletName = (name: string) => (name === "Tunai" ? "Cash" : name)

const matches = (text: string, stored: string, label: string) => [stored, label].some((v) => v.toLowerCase() === text.trim().toLowerCase())

export const findCategory = (text: string, known: string[]) => known.find((name) => matches(text, name, categoryLabel(name)))

export const findWallet = (text: string) => WALLETS.find((name) => matches(text, name, walletName(name))) ?? text.trim()

export const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`

export const money = (value: number) =>
  new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(value)

export const digits = (value: string) => value.replace(/\D/g, "")

// Tanggal lokal (WIB): toISOString() memakai UTC, sehingga input lewat
// tengah malam WIB bisa mundur sehari.
export const localToday = () => {
  const now = new Date()
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}

export const formatDate = (date: string, options: Intl.DateTimeFormatOptions = { day: "numeric", month: "long" }) =>
  new Date(`${date}T00:00:00`).toLocaleDateString("en-GB", options)

// month: "yyyy-MM"
export const formatMonth = (month: string, options: Intl.DateTimeFormatOptions = { month: "long", year: "numeric" }) =>
  new Date(`${month}-01T00:00:00`).toLocaleDateString("en-GB", options)

export const shiftMonth = (month: string, by: number) => {
  const [year, m] = month.split("-").map(Number)
  const d = new Date(year, m - 1 + by, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`
}
