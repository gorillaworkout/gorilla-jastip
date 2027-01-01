"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { addDoc, arrayRemove, arrayUnion, collection, deleteDoc, doc, increment, limit, onSnapshot, orderBy, query, serverTimestamp, setDoc, updateDoc, writeBatch, type WriteBatch } from "firebase/firestore"
import { ChevronLeft, ChevronRight, MoreHorizontal, Plus, X } from "lucide-react"
import { AuthGuard } from "@/components/auth/auth-guard"
import { Sidebar } from "@/components/layout/sidebar"
import { MobileHeader } from "@/components/layout/mobile-header"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { ToastAction } from "@/components/ui/toast"
import { BudgetPanel } from "@/components/uangkuh/budget-panel"
import { CategoryDialog } from "@/components/uangkuh/category-dialog"
import { DueList } from "@/components/uangkuh/due-list"
import type { PeriodProfit } from "@/components/uangkuh/jastip-profit"
import { MoneyFlow, type FlowPulse } from "@/components/uangkuh/money-flow"
import { MonthHistory, type MonthTotals } from "@/components/uangkuh/month-history"
import { BudgetDialog, DebtDialog, GoalDialog, PaymentDialog, RecurringDialog, WalletDialog } from "@/components/uangkuh/plan-dialogs"
import { budgetStatus, dueRecurring, goalForecast, walletNet, type BudgetLevel, type Debt, type DebtInput, type DueItem, type Goal, type GoalInput, type Recurring, type RecurringInput } from "@/components/uangkuh/plans"
import { PlansView, type WalletBalance } from "@/components/uangkuh/plans-view"
import { QuickEntryForm } from "@/components/uangkuh/quick-entry-form"
import { RollingMoney } from "@/components/uangkuh/rolling-money"
import { WALLETS, categoryLabel, digits, findCategory, findWallet, formatMonth, localToday, money, plural, shiftMonth, walletName, type Category, type Kind, type Transaction, type TransactionInput, type TransactionLinks } from "@/components/uangkuh/shared"
import { uangkuhTheme } from "@/components/uangkuh/theme"
import { TransactionDialog } from "@/components/uangkuh/transaction-dialog"
import styles from "@/components/uangkuh/uangkuh.module.css"
import { YearView } from "@/components/uangkuh/year-view"
import { useBodyTheme } from "@/components/uangkuh/use-body-theme"
import { usePlans } from "@/components/uangkuh/use-plans"
import { useAuth } from "@/contexts/auth-context"
import { useToast } from "@/hooks/use-toast"
import { db } from "@/lib/firebase"

type Draft = TransactionInput & { confidence?: number }

type Panel =
  | { type: "budget" }
  | { type: "wallet"; wallet: WalletBalance }
  | { type: "recurring"; item: Recurring | null }
  | { type: "goal"; item: Goal | null }
  | { type: "deposit"; item: Goal }
  | { type: "debt"; item: Debt | null }
  | { type: "payDebt"; item: Debt }

const VIEWS = [{ value: "flow", label: "Flow" }, { value: "plans", label: "Plans" }, { value: "year", label: "Year" }] as const

const TRANSACTION_LIMIT = 500

const DEFAULT_CATEGORIES = [
  ["Keluarga", "Keluarga"], ["Kendaraan", "Kendaraan"], ["Makan", "Makan"],
  ["Kesehatan & Proteksi", "Kesehatan & Proteksi"], ["Tabungan", "Tabungan"],
  ["Belanja", "Belanja"], ["Tagihan", "Tagihan"], ["Pendapatan", "Pendapatan"], ["Lainnya", "Lainnya"],
] as const

// Tebak kategori dari isi pengeluaran (catatan/merchant), BUKAN dari label AI.
// Aturan merchant spesifik menang atas kata kunci umum; hasil selalu nama dari
// daftar kategori user, fallback "Lainnya". Tebakan salah dibetulkan user di draf.
const GUESS_RULES: [string, string[]][] = [
  ["Tagihan", ["pln", "listrik", "pdam", "internet", "wifi", "pulsa", "paket data", "netflix", "spotify", "langganan", "electricity", "subscription"]],
  ["Kesehatan & Proteksi", ["apotek", "pharmacy", "doctor", "medicine", "klinik", "rumah sakit", "dokter", "obat", "vitamin", "asuransi", "bpjs", "puskesmas"]],
  ["Kendaraan", ["pertamina", "shell", "bensin", "fuel", "parking", "train", "taxi", "parkir", "tol", "ojek", "grab", "gojek", "taksi", "bengkel", "kereta", "busway", "transjakarta"]],
  ["Makan", ["warung", "rm ", "rumah makan", "resto", "restoran", "cafe", "kopi", "coffee", "breakfast", "lunch", "dinner", "snack", "jajan", "kuliner", "food", "bakso", "soto", "ayam", "geprek", "seblak", "martabak", "makanan", "sarapan"]],
  ["Belanja", ["indomaret", "alfamart", "alfamidi", "market", "supermarket", "minimarket", "mall", "toko", "shop", "store", "shopee", "tokopedia", "belanja"]],
  ["Tabungan", ["tabungan", "deposito", "reksa", "investasi", "nabung"]],
  ["Pendapatan", ["gaji", "honor", "bonus", "thr", "dividen", "pendapatan", "upah"]],
  ["Keluarga", ["sekolah", "spp", "les", "orang tua"]],
]

const isKasLatihanNote = (note: string) => {
  const text = (note || "").toLowerCase()
  return text.includes("warung cr") || text.includes("warung crown")
}

const guessCategory = (note: string, knownNames: string[], kasLatihanReady: boolean): string => {
  if (isKasLatihanNote(note)) return kasLatihanReady ? "Kas Latihan" : "Lainnya"
  const text = (note || "").toLowerCase()
  for (const [name, keywords] of GUESS_RULES) {
    if (!knownNames.includes(name)) continue
    if (keywords.some((keyword) => text.includes(keyword))) return name
  }
  return "Lainnya"
}

// Parser CSV kecil tanpa dependensi (mendukung field ber-tanda kutip,
// koma, dan baris baru di dalam kutip), supaya file hasil olahan Muse
// bisa diimpor langsung dari perangkat pengguna.
const parseCsv = (text: string): string[][] => {
  const rows: string[][] = []
  let row: string[] = []
  let field = ""
  let quoted = false
  const pushField = () => { row.push(field); field = "" }
  const pushRow = () => { pushField(); rows.push(row); row = [] }
  const clean = text.replace(/^\uFEFF/, "")
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i]
    if (quoted) {
      if (ch === '"') {
        if (clean[i + 1] === '"') { field += '"'; i++ } else { quoted = false }
      } else { field += ch }
    } else if (ch === '"') {
      if (field === "") quoted = true
      else field += ch
    } else if (ch === ",") {
      pushField()
    } else if (ch === "\r") {
      // diabaikan, \n yang menutup baris
    } else if (ch === "\n") {
      pushRow()
    } else {
      field += ch
    }
  }
  if (field !== "" || row.length > 0) pushRow()
  return rows.filter((r) => !(r.length === 1 && r[0].trim() === ""))
}
const parseCsvAmount = (raw: string): number => {
  // "Rp200.000", "200.000,00", dan "200000" semuanya dibaca sebagai 200000.
  const cleaned = raw.replace(/rp/gi, "").trim().replace(/,00$/, "").replace(/\.00$/, "")
  return Number(digits(cleaned))
}
const parseCsvDate = (raw: string): string => {
  const value = raw.trim()
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value
  const parts = value.split("/")
  if (parts.length === 3) {
    const day = parts[0] || "", month = parts[1] || "", year = parts[2] || ""
    if (day && month && year) return `${year.padStart(4, "0")}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`
  }
  return value
}
const sumOf = (items: Transaction[], kind: Kind) => items.reduce((sum, t) => (t.kind === kind ? sum + t.amount : sum), 0)

const byCategory = (items: Transaction[], kind: Kind) => {
  const map = new Map<string, number>()
  for (const t of items) if (t.kind === kind) map.set(t.category, (map.get(t.category) || 0) + t.amount)
  return [...map.entries()].sort((a, b) => b[1] - a[1])
}

const walletLabel = (t: Transaction) => {
  if (t.kind !== "transfer") return walletName(t.wallet || "")
  if (t.wallet && t.walletTo) return `${walletName(t.wallet)} to ${walletName(t.walletTo)}`
  if (t.wallet) return `From ${walletName(t.wallet)}`
  return t.walletTo ? `To ${walletName(t.walletTo)}` : "Transfer"
}

const dayLabel = (date: string, withYear: boolean) => {
  const d = new Date(`${date}T00:00:00`)
  return Number.isNaN(d.getTime()) ? date : d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", ...(withYear && { year: "numeric" }) })
}

function UangkuhContent() {
  const { firebaseUser, user } = useAuth()
  const isOwner = user?.role === "admin"
  const { plans, loaded } = usePlans(firebaseUser?.uid)
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [transactionsLoaded, setTransactionsLoaded] = useState(false)
  const [view, setView] = useState<(typeof VIEWS)[number]["value"]>("flow")
  const [panel, setPanel] = useState<Panel | null>(null)
  const [categories, setCategories] = useState<Category[]>([])
  const { toast } = useToast()
  const [category, setCategory] = useState("Makan")
  const [saving, setSaving] = useState(false)
  const [drafts, setDrafts] = useState<Draft[]>([])
  const [draftSource, setDraftSource] = useState<"ai" | "csv">("ai")
  const [csvErrors, setCsvErrors] = useState<string[]>([])
  const [extracting, setExtracting] = useState(false)
  const [extractError, setExtractError] = useState("")
  const [importWarnings, setImportWarnings] = useState<string[]>([])
  const [skippedCount, setSkippedCount] = useState(0)
  const [monthFilter, setMonthFilter] = useState(() => localToday().slice(0, 7))
  const [form, setForm] = useState<{ editing: Transaction | null; preset?: Partial<TransactionInput>; links?: TransactionLinks } | null>(null)
  const [categoriesOpen, setCategoriesOpen] = useState(false)
  const [allMonths, setAllMonths] = useState(false)
  const [selecting, setSelecting] = useState(false)
  const [pulse, setPulse] = useState<FlowPulse | null>(null)
  const aiInput = useRef<HTMLInputElement>(null)
  const csvInput = useRef<HTMLInputElement>(null)
  const [searchQuery, setSearchQuery] = useState("")
  const [filterCategory, setFilterCategory] = useState("Semua")
  const [filterWallet, setFilterWallet] = useState("Semua")
  const [listLimit, setListLimit] = useState(50)
  const [selectedIds, setSelectedIds] = useState<string[]>([])

  const extractFile = async (file: File) => {
    setExtracting(true); setExtractError(""); setImportWarnings([]); setSkippedCount(0); setCsvErrors([])
    try {
      const token = firebaseUser ? await firebaseUser.getIdToken() : ""
      const form = new FormData(); form.append("file", file)
      const response = await fetch("/api/uangkuh/extract", { method: "POST", headers: token ? { Authorization: `Bearer ${token}` } : {}, body: form })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || "AI couldn’t read the file.")
      const rawDrafts = (result.transactions || []) as Draft[]
      // Tebak kategori dari isi pengeluaran, bukan dari label AI. Kategori
      // "Kas Latihan" dibuat otomatis bila ada draf kas latihan dan kategorinya
      // belum ada (sama seperti tombol Kelola kategori).
      const knownNames = categories.length ? categories.map((c) => c.name) : DEFAULT_CATEGORIES.map(([name]) => name)
      let kasLatihanReady = knownNames.includes("Kas Latihan")
      if (rawDrafts.some((t) => isKasLatihanNote(t.note)) && !kasLatihanReady && firebaseUser && db) {
        try {
          const ref = await addDoc(collection(db, "financeUsers", firebaseUser.uid, "categories"), { name: "Kas Latihan", group: "Lainnya", createdAt: serverTimestamp() })
          setCategories((items) => [...items, { id: ref.id, name: "Kas Latihan", group: "Lainnya" }])
          kasLatihanReady = true
        } catch { /* gagal dibuat: kas latihan jatuh ke Lainnya, bukan Makan */ }
      }
      setDrafts(rawDrafts.map((t) => ({ ...t, category: guessCategory(t.note, knownNames, kasLatihanReady) })))
      setDraftSource("ai")
      setImportWarnings(result.warnings || [])
      if (!result.transactions?.length) setExtractError("No transactions found. Try a clearer screenshot.")
    } catch (error) { setExtractError(error instanceof Error ? error.message : "AI couldn’t read the file.")
    } finally { setExtracting(false) }
  }

  const updateDraft = (index: number, field: keyof Draft, value: string) => setDrafts((items) => items.map((item, i) => i === index ? { ...item, [field]: field === "amount" ? Number(digits(value)) : value } : item))

  const saveDrafts = async () => {
    if (!firebaseUser || !db || !drafts.length) return
    setSaving(true)
    try {
      // Dedup: lewati draft yang sudah ada (tanggal+jenis+nominal+catatan
      // sama) dan duplikat di dalam draft itu sendiri, supaya upload ulang
      // mutasi sebulan yang sama tidak menggandakan transaksi.
      const existing = new Set(transactions.map((t) => `${t.date}|${t.kind}|${t.amount}|${t.note}`))
      const seen = new Set<string>()
      const fresh: Draft[] = []
      let skipped = 0
      for (const item of drafts) {
        const key = `${item.date}|${item.kind}|${item.amount}|${item.note}`
        if (existing.has(key) || seen.has(key)) { skipped += 1; continue }
        seen.add(key); fresh.push(item)
      }
      if (fresh.length) {
        // Batch (maks 400 dokumen per batch) supaya impor ratusan baris
        // dari CSV tidak membanjiri Firestore dengan ratusan request.
        const ref = collection(db, "financeUsers", firebaseUser.uid, "transactions")
        const source = draftSource === "csv" ? "csv" : "ai-screenshot"
        for (let i = 0; i < fresh.length; i += 400) {
          const batch = writeBatch(db)
          for (const item of fresh.slice(i, i + 400)) batch.set(doc(ref), { ...item, source, createdAt: serverTimestamp(), updatedAt: serverTimestamp() })
          await batch.commit()
        }
      }
      setSkippedCount(skipped)
      setDrafts([])
    } catch (error) {
      console.error("Uangkuh draft save failed:", error)
      toast({ title: "Couldn’t save the drafts", description: "Check your connection and try again.", variant: "destructive" })
    } finally { setSaving(false) }
  }

  const clearDraft = (index: number) => {
    if (confirm("Delete this draft?")) setDrafts((items) => items.filter((_, i) => i !== index))
  }

  useBodyTheme()

  useEffect(() => {
    if (!firebaseUser || !db) return
    const transactionRef = collection(db, "financeUsers", firebaseUser.uid, "transactions")
    const categoryRef = collection(db, "financeUsers", firebaseUser.uid, "categories")
    const unsubscribeTransactions = onSnapshot(query(transactionRef, orderBy("date", "desc"), limit(TRANSACTION_LIMIT)), (snapshot) => {
      setTransactions(snapshot.docs.map((item) => ({ id: item.id, ...item.data() } as Transaction)))
      setTransactionsLoaded(true)
    }, (error) => {
      console.error("Uangkuh transaction listener failed:", error)
    })
    const unsubscribeCategories = onSnapshot(categoryRef, (snapshot) => {
      const items = snapshot.docs.map((item) => ({ id: item.id, ...item.data() } as Category))
      // Gabungkan kategori bawaan + kategori Firestore. Sebelumnya, begitu
      // ada satu kategori di Firestore, kategori bawaan lenyap dari pilihan.
      const merged: Category[] = [...DEFAULT_CATEGORIES.map(([name, group], index) => ({ id: `default-${index}`, name, group }))]
      for (const item of items) {
        if (!merged.some((m) => m.name.toLowerCase() === item.name.toLowerCase())) merged.push(item)
      }
      setCategories(merged)
    })
    return () => { unsubscribeTransactions(); unsubscribeCategories() }
  }, [firebaseUser])

  const monthTransactions = useMemo(() => transactions.filter((t) => t.date.startsWith(monthFilter)), [transactions, monthFilter])
  const monthOut = sumOf(monthTransactions, "expense")
  const monthIn = sumOf(monthTransactions, "income")
  const monthTransfer = sumOf(monthTransactions, "transfer")
  const spending = useMemo(() => byCategory(monthTransactions, "expense"), [monthTransactions])
  const earning = useMemo(() => byCategory(monthTransactions, "income"), [monthTransactions])
  const balance = sumOf(transactions, "income") - sumOf(transactions, "expense")
  const reachedLimit = transactions.length >= TRANSACTION_LIMIT
  const today = localToday()
  const spentByCategory = useMemo(() => new Map(spending), [spending])
  const budgetLevels = useMemo(() => {
    const levels: Record<string, BudgetLevel> = {}
    for (const b of plans.budgets) levels[b.category] = budgetStatus(spentByCategory.get(b.category) ?? 0, b.amount, monthFilter, today).level
    return levels
  }, [plans.budgets, spentByCategory, monthFilter, today])
  const dueItems = useMemo(
    () => (loaded.recurring && transactionsLoaded ? dueRecurring(plans.recurring, transactions, today) : []),
    [loaded.recurring, transactionsLoaded, plans.recurring, transactions, today],
  )
  const wallets = useMemo<WalletBalance[]>(() => {
    const oldest = transactions[transactions.length - 1]?.date ?? ""
    return WALLETS.map((name) => {
      const saved = plans.wallets.find((w) => w.name === name)
      if (!saved) return { name, balance: null, stale: false }
      return { name, balance: saved.base + walletNet(name, transactions, saved.since, today), stale: reachedLimit && oldest >= saved.since }
    })
  }, [plans.wallets, transactions, reachedLimit, today])
  const knownWallets = wallets.filter((w) => w.balance !== null)
  const walletTotal = knownWallets.reduce((sum, w) => sum + (w.balance ?? 0), 0)
  const visibleTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return (allMonths ? transactions : monthTransactions).filter((t) => {
      if (q && !(t.note.toLowerCase().includes(q) || t.category.toLowerCase().includes(q) || categoryLabel(t.category).toLowerCase().includes(q))) return false
      if (filterCategory !== "Semua" && t.category !== filterCategory) return false
      if (filterWallet === "Tanpa dompet" && (t.wallet || t.walletTo)) return false
      if (filterWallet !== "Semua" && filterWallet !== "Tanpa dompet" && t.wallet !== filterWallet && t.walletTo !== filterWallet) return false
      return true
    })
  }, [transactions, monthTransactions, allMonths, searchQuery, filterCategory, filterWallet])
  const days = useMemo(() => {
    const groups: { date: string; items: Transaction[] }[] = []
    for (const t of visibleTransactions.slice(0, listLimit)) {
      const last = groups[groups.length - 1]
      if (last?.date === t.date) last.items.push(t)
      else groups.push({ date: t.date, items: [t] })
    }
    return groups
  }, [visibleTransactions, listLimit])
  const history = useMemo<MonthTotals[]>(() => {
    const current = localToday().slice(0, 7)
    return Array.from({ length: 6 }, (_, i) => {
      const key = shiftMonth(current, -i)
      const items = transactions.filter((t) => t.date.startsWith(key))
      return { key, income: sumOf(items, "income"), expense: sumOf(items, "expense") }
    })
  }, [transactions])
  const categoryOptions = categories.length ? categories : DEFAULT_CATEGORIES.map(([name, group], index) => ({ id: String(index), name, group }))

  const importCsvFile = async (file: File) => {
    setCsvErrors([]); setImportWarnings([]); setSkippedCount(0); setExtractError("")
    try {
      const text = await file.text()
      const rows = parseCsv(text)
      if (rows.length < 2) { setCsvErrors(["The CSV file is empty or only has a header."]); return }
      const header = rows[0].map((h) => h.trim().toLowerCase())
      const col = (names: string[]): number => {
        for (const name of names) {
          const index = header.indexOf(name)
          if (index >= 0) return index
        }
        return -1
      }
      const dateCol = col(["tanggal", "date"])
      const kindCol = col(["jenis", "kind", "type"])
      const amountCol = col(["nominal", "amount"])
      const categoryCol = col(["kategori", "category"])
      const noteCol = col(["catatan", "note", "keterangan"])
      const walletCol = col(["dompet", "wallet"])
      const walletToCol = col(["dompet_tujuan", "wallet_to", "tujuan"])
      if (dateCol < 0 || kindCol < 0 || amountCol < 0) {
        setCsvErrors(["Header not recognised. Expected: date,type,amount,category,note."])
        return
      }
      const knownCategories = categoryOptions.map((c) => c.name)
      const valid: Draft[] = []
      const errors: string[] = []
      const warnings: string[] = []
      const unknownCategories = new Set<string>()
      rows.slice(1).forEach((row, i) => {
        const line = i + 2
        const rawKind = (row[kindCol] || "").trim().toLowerCase()
        const kind: Kind | null = ["pengeluaran", "expense", "keluar", "db"].includes(rawKind) ? "expense" : ["pemasukan", "income", "masuk", "cr"].includes(rawKind) ? "income" : ["transfer", "pindah"].includes(rawKind) ? "transfer" : null
        const date = parseCsvDate(row[dateCol] || "")
        const amount = parseCsvAmount(row[amountCol] || "")
        if (!kind) { errors.push(`Row ${line}: unknown type ("${row[kindCol]}").`); return }
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) { errors.push(`Row ${line}: invalid date ("${row[dateCol]}").`); return }
        if (!amount || amount <= 0) { errors.push(`Row ${line}: invalid amount ("${row[amountCol]}").`); return }
        let category = (categoryCol >= 0 ? (row[categoryCol] || "").trim() : "") || "Lainnya"
        const matched = findCategory(category, knownCategories)
        if (matched) category = matched
        else {
          if (!unknownCategories.has(category)) { unknownCategories.add(category); warnings.push(`Unknown category "${category}", changed to Other.`) }
          category = "Lainnya"
        }
        valid.push({ kind, amount, date, category, note: (noteCol >= 0 ? (row[noteCol] || "").trim() : ""), wallet: findWallet(walletCol >= 0 ? row[walletCol] || "" : ""), walletTo: findWallet(walletToCol >= 0 ? row[walletToCol] || "" : "") })
      })
      setCsvErrors(errors)
      setImportWarnings(warnings)
      setDrafts(valid)
      setDraftSource("csv")
      if (!valid.length && !errors.length) setCsvErrors(["There are no rows to import."])
    } catch {
      setCsvErrors(["Couldn’t read the CSV file. Expected: date,type,amount,category,note."])
    }
  }

  const exportCsv = () => {
    const escape = (value: string) => /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value
    const header = "date,type,amount,category,wallet,wallet_to,note"
    const lines = visibleTransactions.map((t) => [t.date, t.kind, String(t.amount), categoryLabel(t.category), walletName(t.wallet || ""), walletName(t.walletTo || ""), t.note].map(escape).join(","))
    const blob = new Blob([[header, ...lines].join("\n")], { type: "text/csv;charset=utf-8" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url; a.download = `uangkuh-${localToday()}.csv`; a.click()
    URL.revokeObjectURL(url)
  }

  const reportFailure = (title: string) => (error: unknown) => {
    console.error(title, error)
    toast({ title, description: "The server rejected the change, so it was undone.", variant: "destructive" })
  }

  const financeCollection = (name: string) => {
    if (!firebaseUser || !db) return null
    return collection(db, "financeUsers", firebaseUser.uid, name)
  }

  // Setoran target, pembayaran utang, dan untung periode ikut berubah saat
  // transaksinya ditambah (sign 1) atau dihapus (sign -1).
  const applyLinks = (batch: WriteBatch, links: TransactionLinks, amount: number, sign: 1 | -1) => {
    const goals = financeCollection("goals")
    const debts = financeCollection("debts")
    const jastip = financeCollection("jastip")
    if (!goals || !debts || !jastip) return
    if (links.goalId && plans.goals.some((g) => g.id === links.goalId)) batch.update(doc(goals, links.goalId), { saved: increment(sign * amount) })
    if (links.debtId && plans.debts.some((d) => d.id === links.debtId)) batch.update(doc(debts, links.debtId), { paid: increment(sign * amount) })
    if (links.periodId) {
      if (sign === 1) batch.set(doc(jastip, links.periodId), { status: "recorded" })
      else batch.delete(doc(jastip, links.periodId))
    }
  }

  const createTransaction = (input: TransactionInput, source: string, links: TransactionLinks = {}, id?: string) => {
    const ref = financeCollection("transactions")
    if (!ref || !db) return
    const batch = writeBatch(db)
    batch.set(id ? doc(ref, id) : doc(ref), { ...input, ...links, source, createdAt: serverTimestamp(), updatedAt: serverTimestamp() })
    applyLinks(batch, links, input.amount, 1)
    batch.commit().catch(reportFailure("Couldn’t save the transaction"))
    if (input.kind === "expense") setPulse((current) => ({ id: (current?.id ?? 0) + 1, category: input.category }))
  }

  // Penyimpanan tidak ditunggu: Firestore langsung menampilkan perubahannya,
  // dan saat offline promise-nya baru selesai setelah online lagi.
  const saveTransaction = (input: TransactionInput) => {
    const ref = financeCollection("transactions")
    if (!ref || !db || !form) return
    if (form.editing) {
      const { goalId, debtId, id, amount } = form.editing
      const batch = writeBatch(db)
      batch.update(doc(ref, id), { ...input, updatedAt: serverTimestamp() })
      if (input.amount !== amount) applyLinks(batch, { goalId, debtId }, input.amount - amount, 1)
      batch.commit().catch(reportFailure("Couldn’t save the transaction"))
    } else {
      createTransaction(input, form.links?.periodId ? "jastip" : "manual", form.links)
      if (input.kind === "expense") setCategory(input.category)
    }
    setMonthFilter(input.date.slice(0, 7))
    setForm(null)
    toast({ title: form.editing ? "Changes saved" : "Transaction saved" })
  }

  const duplicate = (item: Transaction) => {
    if (!firebaseUser || !db) return
    // Tanpa tautan rencana, supaya salinannya tidak terhitung sebagai setoran atau tagihan yang sama
    const { kind, amount, category, note, wallet = "", walletTo = "" } = item
    createTransaction({ kind, amount, category, note, wallet, walletTo, date: localToday() }, "duplicate")
    setMonthFilter(localToday().slice(0, 7))
    setForm(null)
    toast({ title: "Added again for today" })
  }

  const restore = (items: Transaction[]) => {
    if (!firebaseUser || !db) return
    const batch = writeBatch(db)
    const ref = collection(db, "financeUsers", firebaseUser.uid, "transactions")
    for (const { id, ...rest } of items) {
      batch.set(doc(ref, id), { ...rest, updatedAt: serverTimestamp() })
      applyLinks(batch, rest, rest.amount, 1)
    }
    batch.commit().catch(reportFailure("Couldn’t restore the transactions"))
  }

  const deleteItems = (items: Transaction[]) => {
    if (!firebaseUser || !db) return
    const batch = writeBatch(db)
    for (const item of items) {
      batch.delete(doc(db, "financeUsers", firebaseUser.uid, "transactions", item.id))
      applyLinks(batch, item, item.amount, -1)
    }
    batch.commit().catch(reportFailure("Couldn’t delete the transactions"))
    toast({
      title: `${plural(items.length, "transaction")} deleted`,
      action: <ToastAction altText="Undo delete" onClick={() => restore(items)}>Undo</ToastAction>,
    })
  }

  const remove = (item: Transaction) => {
    if (!confirm("Delete this transaction?")) return
    deleteItems([item])
    setForm(null)
  }

  const stopSelecting = () => {
    setSelecting(false)
    setSelectedIds([])
  }

  // Hanya yang sedang terlihat, supaya tidak ada yang terhapus diam-diam di balik filter
  const selectedItems = visibleTransactions.filter((t) => selectedIds.includes(t.id))

  const removeSelected = () => {
    if (!selectedItems.length || !confirm(`Delete ${plural(selectedItems.length, "selected transaction")}?`)) return
    deleteItems(selectedItems)
    stopSelecting()
  }

  const isDefaultCategory = (item: Category) => DEFAULT_CATEGORIES.some(([name]) => name === item.name)

  const addCategory = (name: string, group: string) => {
    if (!firebaseUser || !db) return
    addDoc(collection(db, "financeUsers", firebaseUser.uid, "categories"), { name, group, createdAt: serverTimestamp() })
      .catch(reportFailure("Couldn’t add the category"))
  }

  const removeCategory = (item: Category) => {
    if (!firebaseUser || !db || isDefaultCategory(item)) return
    if (!confirm(`Delete the category ${item.name}?`)) return
    deleteDoc(doc(db, "financeUsers", firebaseUser.uid, "categories", item.id)).catch(reportFailure("Couldn’t delete the category"))
    if (category === item.name) setCategory("Lainnya")
  }

  const closePanel = (message?: string) => {
    setPanel(null)
    if (message) toast({ title: message })
  }

  const undoToast = (title: string, undo: () => void) =>
    toast({ title, action: <ToastAction altText="Undo" onClick={undo}>Undo</ToastAction> })

  const saveBudgets = (values: Record<string, number>) => {
    const ref = financeCollection("budgets")
    if (!ref || !db) return
    const batch = writeBatch(db)
    for (const [name, amount] of Object.entries(values)) {
      const target = doc(ref, encodeURIComponent(name))
      if (amount > 0) batch.set(target, { category: name, amount })
      else batch.delete(target)
    }
    batch.commit().catch(reportFailure("Couldn’t save the budgets"))
    closePanel("Budgets saved")
  }

  // Saldo yang diisi sudah termasuk transaksi hari ini, jadi transaksi hari ini dikurangkan dari dasarnya
  const saveWallet = (name: string, balance: number) => {
    const ref = financeCollection("wallets")
    if (!ref) return
    setDoc(doc(ref, encodeURIComponent(name)), { name, base: balance - walletNet(name, transactions, today, today), since: today })
      .catch(reportFailure("Couldn’t save the balance"))
    closePanel("Balance saved")
  }

  const savePlan = (name: "recurring" | "goals" | "debts", id: string | undefined, data: RecurringInput | GoalInput | DebtInput | (DebtInput & { paid: number }), message: string) => {
    const ref = financeCollection(name)
    if (!ref) return
    const write = id ? updateDoc(doc(ref, id), { ...data }) : setDoc(doc(ref), { ...data, createdAt: serverTimestamp() })
    write.catch(reportFailure("Couldn’t save"))
    closePanel(message)
  }

  const removePlan = (name: "recurring" | "goals" | "debts", id: string, label: string) => {
    const ref = financeCollection(name)
    if (!ref || !confirm(`Delete "${label}"? Transactions you already recorded will stay.`)) return
    deleteDoc(doc(ref, id)).catch(reportFailure("Couldn’t delete"))
    closePanel(`${label} deleted`)
  }

  const recordDue = ({ item, month, date }: DueItem) => {
    const { kind, amount, category, note, wallet, walletTo } = item
    // ID tetap per bulan, supaya tagihan yang sama tidak tercatat dua kali dari dua perangkat
    createTransaction({ kind, amount, category, note, wallet, walletTo, date }, "recurring", { recurringId: item.id, recurringMonth: month }, `rutin-${item.id}-${month}`)
    toast({ title: `${note} recorded` })
  }

  const skipDue = ({ item, month }: DueItem) => {
    const ref = financeCollection("recurring")
    if (!ref) return
    updateDoc(doc(ref, item.id), { skipped: arrayUnion(month) }).catch(reportFailure("Couldn’t skip"))
    undoToast(`${item.note} skipped this month`, () => {
      updateDoc(doc(ref, item.id), { skipped: arrayRemove(month) }).catch(reportFailure("Couldn’t undo"))
    })
  }

  const deposit = (goal: Goal, amount: number, wallet: string) => {
    createTransaction({ kind: "expense", amount, category: "Tabungan", date: today, note: goal.name, wallet, walletTo: "" }, "goal", { goalId: goal.id })
    closePanel(goal.saved < goal.target && goal.saved + amount >= goal.target ? `${goal.name} reached!` : "Money added")
  }

  // Pinjam-meminjam dicatat sebagai transfer: saldo dompet berubah, tapi bukan pemasukan atau pengeluaran
  const debtTransfer = (person: string, note: string, amount: number, date: string, wallet: string, outgoing: boolean, links?: TransactionLinks) =>
    createTransaction({ kind: "transfer", amount, category: "Lainnya", date, note: `${note} ${person}`, wallet: outgoing ? wallet : "", walletTo: outgoing ? "" : wallet }, "debt", links)

  const saveDebt = (editing: Debt | null, input: DebtInput, wallet: string) => {
    if (editing) return savePlan("debts", editing.id, input, "Debt saved")
    const lent = input.direction === "lent"
    if (wallet) debtTransfer(input.person, lent ? "Loan to" : "Loan from", input.amount, input.date, wallet, lent)
    savePlan("debts", undefined, { ...input, paid: 0 }, "Debt saved")
  }

  const payDebt = (debt: Debt, amount: number, wallet: string) => {
    const lent = debt.direction === "lent"
    const ref = financeCollection("debts")
    if (!ref) return
    if (wallet) {
      debtTransfer(debt.person, lent ? "Payment from" : "Payment to", amount, today, wallet, !lent, { debtId: debt.id })
      closePanel("Payment recorded")
      return
    }
    const change = (value: number) => updateDoc(doc(ref, debt.id), { paid: increment(value) }).catch(reportFailure("Couldn’t record the payment"))
    void change(amount)
    closePanel()
    undoToast("Payment recorded", () => void change(-amount))
  }

  const recordPeriod = (period: PeriodProfit) =>
    setForm({
      editing: null,
      preset: {
        kind: period.netProfit < 0 ? "expense" : "income",
        amount: Math.abs(period.netProfit),
        category: period.netProfit < 0 ? "Lainnya" : "Pendapatan",
        note: `${period.netProfit < 0 ? "Jastip loss" : "Jastip profit"} ${period.name}`,
      },
      links: { periodId: period.id },
    })

  const skipPeriod = (period: PeriodProfit) => {
    const ref = financeCollection("jastip")
    if (!ref) return
    setDoc(doc(ref, period.id), { status: "skipped" }).catch(reportFailure("Couldn’t skip"))
    undoToast(`${period.name} skipped`, () => {
      deleteDoc(doc(ref, period.id)).catch(reportFailure("Couldn’t undo"))
    })
  }

  const toggleCategory = (name: string) => setFilterCategory((current) => (current === name ? "Semua" : name))
  const filtering = filterCategory !== "Semua" || filterWallet !== "Semua" || searchQuery !== ""
  const clearFilters = () => {
    setSearchQuery("")
    setFilterCategory("Semua")
    setFilterWallet("Semua")
  }

  return (
    <div className={`${uangkuhTheme} flex h-[100dvh]`}>
      <Sidebar />
      <main className="relative min-w-0 flex-1 overflow-auto pb-28 md:pb-12">
        <MobileHeader title="Uangkuh" />
        <input ref={aiInput} className="hidden" type="file" aria-label="Import photo or PDF" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={(e) => { const file = e.target.files?.[0]; if (file) void extractFile(file); e.currentTarget.value = "" }} />
        <input ref={csvInput} className="hidden" type="file" aria-label="Import CSV" accept=".csv,text/csv" onChange={(e) => { const file = e.target.files?.[0]; if (file) void importCsvFile(file); e.currentTarget.value = "" }} />

        {/* Hasil impor di paling atas, karena harus diperiksa sebelum tersimpan */}
        <div className="mx-auto max-w-6xl px-4 sm:px-8">
          <div className="space-y-3 py-4 empty:hidden" aria-live="polite">
            {extractError && <Notice tone="error" onClose={() => setExtractError("")}>{extractError}</Notice>}
            {importWarnings.length > 0 && <Notice onClose={() => setImportWarnings([])}>{importWarnings.map((w, i) => <p key={i}>{w}</p>)}</Notice>}
            {csvErrors.length > 0 && (
              <Notice tone="error" onClose={() => setCsvErrors([])}>
                <p className="font-semibold">Skipped CSV rows</p>
                {csvErrors.slice(0, 20).map((w, i) => <p key={i}>{w}</p>)}
                {csvErrors.length > 20 && <p>And {csvErrors.length - 20} more.</p>}
              </Notice>
            )}
            {skippedCount > 0 && <Notice onClose={() => setSkippedCount(0)}>{plural(skippedCount, "transaction")} skipped because you already imported them.</Notice>}
          </div>

          {drafts.length > 0 && (
            <section aria-labelledby="draf" className="pb-8 pt-4">
              <h2 id="draf" className="text-lg font-semibold">Check {plural(drafts.length, "transaction")} from {draftSource === "csv" ? "CSV" : "file"}</h2>
              <p className="mt-1 text-sm text-muted-foreground">Not saved yet. Fix anything that’s wrong, then save.</p>
              <ul className="mt-3 divide-y">
                {drafts.map((item, index) => (
                  <li key={index} className="grid grid-cols-2 gap-2 py-3 lg:grid-cols-[8.5rem_9rem_9.5rem_11rem_1fr_auto]">
                    <Select value={item.kind} onValueChange={(value) => updateDraft(index, "kind", value)}>
                      <SelectTrigger className="h-11 w-full" aria-label="Type"><SelectValue /></SelectTrigger>
                      <SelectContent className={uangkuhTheme}><SelectItem value="expense">Out</SelectItem><SelectItem value="income">In</SelectItem><SelectItem value="transfer">Transfer</SelectItem></SelectContent>
                    </Select>
                    <Input className="h-11 font-semibold" aria-label="Amount" inputMode="numeric" value={money(item.amount)} onChange={(e) => updateDraft(index, "amount", e.target.value)} />
                    <Input className="h-11" aria-label="Date" type="date" value={item.date} onChange={(e) => updateDraft(index, "date", e.target.value)} />
                    <Select value={item.category} onValueChange={(value) => updateDraft(index, "category", value)}>
                      <SelectTrigger className="h-11 w-full" aria-label="Category"><SelectValue /></SelectTrigger>
                      <SelectContent className={uangkuhTheme}>{categoryOptions.map((c) => <SelectItem key={c.id} value={c.name}>{categoryLabel(c.name)}</SelectItem>)}</SelectContent>
                    </Select>
                    <div className="col-span-2 flex gap-2 lg:contents">
                      <div className="min-w-0 flex-1">
                        <Input className="h-11" aria-label="Note" value={item.note} onChange={(e) => updateDraft(index, "note", e.target.value)} placeholder="Shop or note" />
                        {draftSource === "ai" && (item.confidence ?? 0.5) < 0.7 && <p className="mt-1 text-sm text-[color:var(--out)]">AI isn’t sure about this one. Check it.</p>}
                      </div>
                      <Button variant="ghost" size="icon" className="h-11 w-11 shrink-0" aria-label="Delete draft" onClick={() => clearDraft(index)}><X className="h-4 w-4" /></Button>
                    </div>
                  </li>
                ))}
              </ul>
              <Button onClick={saveDrafts} disabled={saving} className="mt-3 h-12 w-full px-6 sm:w-auto">{saving ? "Saving…" : `Save ${plural(drafts.length, "transaction")}`}</Button>
            </section>
          )}
        </div>

        <div className="mx-auto max-w-6xl px-4 pt-4 sm:px-8 sm:pt-6">
          <div role="group" aria-label="View" className="relative grid grid-cols-3 rounded-md bg-[var(--raised)] p-1 sm:w-96">
            <span aria-hidden className={styles.pill} style={{ "--count": 3, transform: `translateX(${VIEWS.findIndex((v) => v.value === view) * 100}%)`, backgroundColor: "hsl(var(--primary))" } as React.CSSProperties} />
            {VIEWS.map((v) => (
              <button key={v.value} type="button" aria-pressed={view === v.value} onClick={() => setView(v.value)} className={`relative h-10 rounded font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring ${view === v.value ? "text-[color:var(--on-bright)]" : "text-muted-foreground hover:text-foreground"}`}>
                {v.label}
              </button>
            ))}
          </div>
        </div>

        {view === "plans" && (
          <PlansView
            plans={plans}
            jastipReady={Boolean(loaded.jastip)}
            wallets={wallets}
            transactions={transactions}
            today={today}
            onEditWallet={(wallet) => setPanel({ type: "wallet", wallet })}
            onEditRecurring={(item) => setPanel({ type: "recurring", item })}
            onEditGoal={(item) => setPanel({ type: "goal", item })}
            onDeposit={(item) => setPanel({ type: "deposit", item })}
            onEditDebt={(item) => setPanel({ type: "debt", item })}
            onPayDebt={(item) => setPanel({ type: "payDebt", item })}
            onRecordPeriod={recordPeriod}
            onSkipPeriod={skipPeriod}
          />
        )}

        {view === "year" && <YearView uid={firebaseUser?.uid} onSelectMonth={(month) => { setMonthFilter(month); setView("flow") }} />}

        {view === "flow" && <>
        <div className="border-b">
          <div className="mx-auto max-w-6xl px-4 pb-8 pt-3 sm:px-8">
            <div className="flex items-center justify-between gap-2">
              <div className="-ml-3 flex items-center">
                <Button variant="ghost" size="icon" className="h-11 w-11" aria-label="Previous month" onClick={() => setMonthFilter((m) => shiftMonth(m, -1))}><ChevronLeft className="h-5 w-5" /></Button>
                <span aria-live="polite" className="min-w-[8.5rem] text-center font-semibold">{formatMonth(monthFilter)}</span>
                <Button variant="ghost" size="icon" className="h-11 w-11" aria-label="Next month" onClick={() => setMonthFilter((m) => shiftMonth(m, 1))}><ChevronRight className="h-5 w-5" /></Button>
              </div>
              <div className="flex items-center gap-2">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" className="h-11 px-3" disabled={extracting}>
                      {extracting ? "Reading file…" : <><MoreHorizontal className="h-5 w-5" /><span className="sr-only sm:not-sr-only">Import and more</span></>}
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className={`${uangkuhTheme} w-64`}>
                    {isOwner && <DropdownMenuItem className="min-h-11" onSelect={() => aiInput.current?.click()}>Import statement photo or PDF</DropdownMenuItem>}
                    <DropdownMenuItem className="min-h-11" onSelect={() => csvInput.current?.click()}>Import CSV file</DropdownMenuItem>
                    <DropdownMenuItem className="min-h-11" disabled={!visibleTransactions.length} onSelect={exportCsv}>Export {plural(visibleTransactions.length, "transaction")} to CSV</DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem className="min-h-11" onSelect={() => setCategoriesOpen(true)}>Edit categories</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
                <Button className="hidden h-11 px-5 md:inline-flex" onClick={() => setForm({ editing: null })}>Add transaction</Button>
              </div>
            </div>

            <h1 className={`${styles.display} mt-6 text-[1.75rem] leading-[1.2] sm:text-[3rem]`}>
              {monthOut === 0 && monthIn === 0 ? (
                <>No money in or out in {formatMonth(monthFilter, { month: "long" })} yet.</>
              ) : (
                <>
                  <span className="block"><span className="text-[color:var(--in)]"><RollingMoney value={monthIn} /></span> in,</span>
                  <span className="block"><span className="text-[color:var(--out)]"><RollingMoney value={monthOut} /></span> out.</span>
                </>
              )}
            </h1>
            <p className="mt-3 max-w-prose text-muted-foreground">
              {monthIn >= monthOut ? "Left" : "Short"} this month: <strong className="font-semibold text-foreground">{money(Math.abs(monthIn - monthOut))}</strong>.
              {monthTransfer > 0 && <> Transfers: {money(monthTransfer)}.</>}{" "}
              {knownWallets.length > 0
                ? <>Balance in {plural(knownWallets.length, "wallet")}: {money(walletTotal)}.</>
                : <>{reachedLimit ? `Balance from your latest ${TRANSACTION_LIMIT} transactions` : "Balance from all records"}: {money(balance)}.</>}
            </p>

            <QuickEntryForm guessCategory={(note) => guessCategory(note, categoryOptions.map((c) => c.name), categoryOptions.some((c) => c.name === "Kas Latihan"))} onEntry={(preset) => setForm({ editing: null, preset })} />

            {dueItems.length > 0 && <DueList items={dueItems} onRecord={recordDue} onSkip={skipDue} />}

            {spending.length > 0 && (
              <section aria-labelledby="ke-mana" className="mt-8">
                <h2 id="ke-mana" className="mb-3 text-lg font-semibold">Where the money goes</h2>
                <MoneyFlow items={spending} levels={budgetLevels} selected={filterCategory} pulse={pulse} onSelect={toggleCategory} />
              </section>
            )}
            {earning.length > 0 && (
              <p className="mt-4 text-sm text-muted-foreground">
                Money in from{" "}
                {earning.map(([name, amount], i) => (
                  <span key={name}>
                    {i > 0 && ", "}
                    <button type="button" aria-pressed={filterCategory === name} onClick={() => toggleCategory(name)} className="rounded font-semibold text-[color:var(--in)] underline-offset-4 hover:underline aria-pressed:underline">{categoryLabel(name)} {money(amount)}</button>
                  </span>
                ))}
                .
              </p>
            )}
            <BudgetPanel budgets={plans.budgets} spent={spentByCategory} month={monthFilter} today={today} onEdit={() => setPanel({ type: "budget" })} />
          </div>
        </div>

        <div className="mx-auto max-w-6xl px-4 sm:px-8">
          <div className="mt-8 grid gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,1fr)_17rem]">
            <section aria-labelledby="daftar" className="min-w-0">
              <div className="flex min-h-11 flex-wrap items-center justify-between gap-2">
                <h2 id="daftar" className="text-lg font-semibold">{allMonths ? "Transactions in all months" : `Transactions in ${formatMonth(monthFilter, { month: "long" })}`}</h2>
                {selecting ? (
                  <div className="flex gap-1">
                    <Button variant="ghost" className="h-11 text-[color:var(--out)]" disabled={!selectedItems.length} onClick={removeSelected}>Delete {selectedItems.length}</Button>
                    <Button variant="ghost" className="h-11" onClick={stopSelecting}>Done</Button>
                  </div>
                ) : (
                  visibleTransactions.length > 0 && <Button variant="ghost" className="-mr-4 h-11" onClick={() => setSelecting(true)}>Select</Button>
                )}
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-[1fr_11rem_10rem]">
                <Input type="search" aria-label="Search transactions" className="col-span-2 h-11 sm:col-span-1" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Search notes or categories" />
                <Select value={filterCategory} onValueChange={setFilterCategory}>
                  <SelectTrigger className="h-11 w-full" aria-label="Filter by category"><SelectValue /></SelectTrigger>
                  <SelectContent className={uangkuhTheme}><SelectItem value="Semua">All categories</SelectItem>{[...new Set([...categoryOptions.map((c) => c.name), ...transactions.map((t) => t.category)])].filter(Boolean).map((name) => <SelectItem key={name} value={name}>{categoryLabel(name)}</SelectItem>)}</SelectContent>
                </Select>
                <Select value={filterWallet} onValueChange={setFilterWallet}>
                  <SelectTrigger className="h-11 w-full" aria-label="Filter by wallet"><SelectValue /></SelectTrigger>
                  <SelectContent className={uangkuhTheme}><SelectItem value="Semua">All wallets</SelectItem>{WALLETS.map((w) => <SelectItem key={w} value={w}>{walletName(w)}</SelectItem>)}<SelectItem value="Tanpa dompet">No wallet</SelectItem></SelectContent>
                </Select>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-x-6">
                <Label className="flex min-h-11 items-center gap-2 font-normal"><input type="checkbox" className="h-4 w-4 accent-[hsl(var(--primary))]" checked={allMonths} onChange={(e) => setAllMonths(e.target.checked)} />Show all months</Label>
                {filtering && <button type="button" className="min-h-11 rounded text-sm font-medium underline underline-offset-4" onClick={clearFilters}>Clear filters</button>}
              </div>

              {days.length === 0 ? (
                <p className="py-10 text-muted-foreground">{filtering ? "No transactions match these filters." : `No transactions yet. Add one, or import a ${isOwner ? "bank statement" : "CSV file"} from the menu above.`}</p>
              ) : (
                days.map((day) => (
                  <div key={day.date} className="mt-5">
                    <h3 className="border-b pb-2 text-sm text-muted-foreground">{dayLabel(day.date, allMonths)}</h3>
                    <ul>
                      {day.items.map((item) => {
                        const detail = [item.kind !== "transfer" && item.note ? categoryLabel(item.category) : "", walletLabel(item)].filter(Boolean).join(", ")
                        const checked = selectedIds.includes(item.id)
                        return (
                          <li key={item.id}>
                            <button
                              type="button"
                              aria-pressed={selecting ? checked : undefined}
                              onClick={() => selecting ? setSelectedIds((ids) => checked ? ids.filter((id) => id !== item.id) : [...ids, item.id]) : setForm({ editing: item })}
                              className={`-mx-2 flex min-h-14 w-[calc(100%+1rem)] items-center gap-3 rounded px-2 py-2 text-left outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring ${selecting && checked ? "bg-accent" : ""}`}
                            >
                              {selecting && <span aria-hidden className={`h-5 w-5 shrink-0 rounded-sm border-2 ${checked ? "border-[hsl(var(--primary))] bg-[hsl(var(--primary))]" : "border-input"}`} />}
                              <span className="min-w-0 flex-1">
                                <span className="line-clamp-2 break-words font-medium">{item.note || (item.kind === "transfer" ? "Transfer" : categoryLabel(item.category))}</span>
                                {detail && <span className="block truncate text-sm text-muted-foreground">{detail}</span>}
                              </span>
                              <span className={`shrink-0 font-semibold ${item.kind === "income" ? "text-[color:var(--in)]" : item.kind === "transfer" ? "text-[color:var(--move)]" : ""}`}>{item.kind === "income" ? "+" : ""}{money(item.amount)}</span>
                            </button>
                          </li>
                        )
                      })}
                    </ul>
                  </div>
                ))
              )}
              {visibleTransactions.length > listLimit && <Button variant="outline" className="mt-4 h-11 w-full" onClick={() => setListLimit((n) => n + 50)}>Show {Math.min(50, visibleTransactions.length - listLimit)} more</Button>}
              {reachedLimit && <p className="mt-4 text-sm text-muted-foreground">This page loads your latest {TRANSACTION_LIMIT} transactions, so older months may be incomplete.</p>}
            </section>
            <MonthHistory months={history} selected={monthFilter} onSelect={setMonthFilter} />
          </div>
        </div>
        </>}

        <Button className="fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] left-4 right-4 z-10 h-14 text-base shadow-lg md:hidden" onClick={() => setForm({ editing: null })}><Plus className="h-5 w-5" />Add transaction</Button>

        {form && <TransactionDialog editing={form.editing} preset={form.preset} defaultCategory={category} categories={categoryOptions} onClose={() => setForm(null)} onSave={saveTransaction} onDuplicate={duplicate} onDelete={remove} />}
        {categoriesOpen && <CategoryDialog categories={categoryOptions} isDefault={isDefaultCategory} onAdd={addCategory} onRemove={removeCategory} onClose={() => setCategoriesOpen(false)} />}
        {panel?.type === "budget" && <BudgetDialog categories={categoryOptions.filter((c) => c.name !== "Pendapatan")} budgets={plans.budgets} onSave={saveBudgets} onClose={() => setPanel(null)} />}
        {panel?.type === "wallet" && <WalletDialog name={panel.wallet.name} balance={panel.wallet.balance} onSave={(amount) => saveWallet(panel.wallet.name, amount)} onClose={() => setPanel(null)} />}
        {panel?.type === "recurring" && <RecurringDialog editing={panel.item} categories={categoryOptions} onSave={(input) => savePlan("recurring", panel.item?.id, input, "Recurring transaction saved")} onDelete={(item) => removePlan("recurring", item.id, item.note)} onClose={() => setPanel(null)} />}
        {panel?.type === "goal" && <GoalDialog editing={panel.item} onSave={(input) => savePlan("goals", panel.item?.id, input, "Goal saved")} onDelete={(item) => removePlan("goals", item.id, item.name)} onClose={() => setPanel(null)} />}
        {panel?.type === "deposit" && <PaymentDialog title={`Add money to ${panel.item.name}`} description="Recorded as an expense in Savings." walletLabel="From wallet" suggested={goalForecast(panel.item, transactions, today).needed ?? 0} submitLabel="Add money" onSave={(amount, wallet) => deposit(panel.item, amount, wallet)} onClose={() => setPanel(null)} />}
        {panel?.type === "debt" && <DebtDialog editing={panel.item} onSave={(input, wallet) => saveDebt(panel.item, input, wallet)} onDelete={(item) => removePlan("debts", item.id, `Debt with ${item.person}`)} onClose={() => setPanel(null)} />}
        {panel?.type === "payDebt" && <PaymentDialog title={panel.item.direction === "lent" ? `Payment from ${panel.item.person}` : `Pay ${panel.item.person}`} description="Choose a wallet to update its balance too." walletLabel={panel.item.direction === "lent" ? "Into wallet" : "From wallet"} suggested={panel.item.amount - panel.item.paid} max={panel.item.amount - panel.item.paid} submitLabel="Save payment" onSave={(amount, wallet) => payDebt(panel.item, amount, wallet)} onClose={() => setPanel(null)} />}
      </main>
    </div>
  )
}

function Notice({ tone = "info", onClose, children }: { tone?: "info" | "error"; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className={`flex items-start gap-3 border-l-4 bg-[var(--raised)] py-1 pl-4 pr-1 text-sm ${tone === "error" ? "border-[color:var(--out)]" : "border-[color:var(--in)]"}`}>
      <div className="min-w-0 flex-1 break-words py-2.5">{children}</div>
      <Button variant="ghost" size="icon" className="h-11 w-11 shrink-0" aria-label="Close notice" onClick={onClose}><X className="h-4 w-4" /></Button>
    </div>
  )
}

export default function UangkuhPage() { return <AuthGuard><UangkuhContent /></AuthGuard> }
