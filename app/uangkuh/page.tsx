"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { addDoc, collection, deleteDoc, doc, limit, onSnapshot, orderBy, query, serverTimestamp, updateDoc, writeBatch } from "firebase/firestore"
import { ChevronLeft, ChevronRight, MoreHorizontal, Plus, X } from "lucide-react"
import { AdminGuard } from "@/components/auth/admin-guard"
import { Sidebar } from "@/components/layout/sidebar"
import { MobileHeader } from "@/components/layout/mobile-header"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { ToastAction } from "@/components/ui/toast"
import { CategoryDialog } from "@/components/uangkuh/category-dialog"
import { MoneyFlow, type FlowPulse } from "@/components/uangkuh/money-flow"
import { MonthHistory, type MonthTotals } from "@/components/uangkuh/month-history"
import { RollingMoney } from "@/components/uangkuh/rolling-money"
import { WALLETS, digits, formatMonth, localToday, money, shiftMonth, type Category, type Kind, type Transaction, type TransactionInput } from "@/components/uangkuh/shared"
import { uangkuhTheme } from "@/components/uangkuh/theme"
import { TransactionDialog } from "@/components/uangkuh/transaction-dialog"
import styles from "@/components/uangkuh/uangkuh.module.css"
import { useAuth } from "@/contexts/auth-context"
import { useToast } from "@/hooks/use-toast"
import { db } from "@/lib/firebase"

type Draft = TransactionInput & { confidence?: number }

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
  ["Tagihan", ["pln", "listrik", "pdam", "internet", "wifi", "pulsa", "paket data", "netflix", "spotify", "langganan"]],
  ["Kesehatan & Proteksi", ["apotek", "klinik", "rumah sakit", "dokter", "obat", "vitamin", "asuransi", "bpjs", "puskesmas"]],
  ["Kendaraan", ["pertamina", "shell", "bensin", "parkir", "tol", "ojek", "grab", "gojek", "taksi", "bengkel", "kereta", "busway", "transjakarta"]],
  ["Makan", ["warung", "rm ", "rumah makan", "resto", "restoran", "cafe", "kopi", "jajan", "kuliner", "food", "bakso", "soto", "ayam", "geprek", "seblak", "martabak", "makanan", "sarapan"]],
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

const walletLabel = (t: Transaction) =>
  t.kind === "transfer" ? (t.wallet || t.walletTo ? `${t.wallet || "?"} ke ${t.walletTo || "?"}` : "Transfer") : t.wallet || ""

const dayLabel = (date: string, withYear: boolean) => {
  const d = new Date(`${date}T00:00:00`)
  return Number.isNaN(d.getTime()) ? date : d.toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", ...(withYear && { year: "numeric" }) })
}

function UangkuhContent() {
  const { firebaseUser } = useAuth()
  const [transactions, setTransactions] = useState<Transaction[]>([])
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
  const [form, setForm] = useState<{ editing: Transaction | null } | null>(null)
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
      if (!response.ok) throw new Error(result.error || "AI gagal membaca file.")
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
      if (!result.transactions?.length) setExtractError("Tidak ada transaksi yang terbaca. Coba screenshot lebih jelas.")
    } catch (error) { setExtractError(error instanceof Error ? error.message : "AI gagal membaca file.")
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
      toast({ title: "Draf gagal disimpan", description: "Cek koneksi lalu coba lagi.", variant: "destructive" })
    } finally { setSaving(false) }
  }

  const clearDraft = (index: number) => {
    if (confirm("Hapus draft ini?")) setDrafts((items) => items.filter((_, i) => i !== index))
  }

  // Notifikasi dan menu samping di HP dirender di luar halaman ini, jadi temanya dipasang di body
  useEffect(() => {
    const classes = uangkuhTheme.split(" ")
    document.body.classList.add(...classes)
    return () => document.body.classList.remove(...classes)
  }, [])

  useEffect(() => {
    if (!firebaseUser || !db) return
    const transactionRef = collection(db, "financeUsers", firebaseUser.uid, "transactions")
    const categoryRef = collection(db, "financeUsers", firebaseUser.uid, "categories")
    const unsubscribeTransactions = onSnapshot(query(transactionRef, orderBy("date", "desc"), limit(TRANSACTION_LIMIT)), (snapshot) => {
      setTransactions(snapshot.docs.map((item) => ({ id: item.id, ...item.data() } as Transaction)))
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
  const visibleTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return (allMonths ? transactions : monthTransactions).filter((t) => {
      if (q && !(t.note.toLowerCase().includes(q) || t.category.toLowerCase().includes(q))) return false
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
      if (rows.length < 2) { setCsvErrors(["File CSV kosong atau hanya berisi header."]); return }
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
        setCsvErrors(["Header tidak dikenali. Format: tanggal,jenis,nominal,kategori,catatan."])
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
        if (!kind) { errors.push(`Baris ${line}: jenis tidak dikenali ("${row[kindCol]}").`); return }
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) { errors.push(`Baris ${line}: tanggal tidak valid ("${row[dateCol]}").`); return }
        if (!amount || amount <= 0) { errors.push(`Baris ${line}: nominal tidak valid ("${row[amountCol]}").`); return }
        let category = (categoryCol >= 0 ? (row[categoryCol] || "").trim() : "") || "Lainnya"
        const matched = knownCategories.find((name) => name.toLowerCase() === category.toLowerCase())
        if (matched) category = matched
        else {
          if (!unknownCategories.has(category)) { unknownCategories.add(category); warnings.push(`Kategori "${category}" tidak dikenal, diubah ke Lainnya.`) }
          category = "Lainnya"
        }
        valid.push({ kind, amount, date, category, note: (noteCol >= 0 ? (row[noteCol] || "").trim() : ""), wallet: (walletCol >= 0 ? (row[walletCol] || "").trim() : ""), walletTo: (walletToCol >= 0 ? (row[walletToCol] || "").trim() : "") })
      })
      setCsvErrors(errors)
      setImportWarnings(warnings)
      setDrafts(valid)
      setDraftSource("csv")
      if (!valid.length && !errors.length) setCsvErrors(["Tidak ada baris yang bisa diimpor."])
    } catch {
      setCsvErrors(["File CSV gagal dibaca. Pastikan formatnya tanggal,jenis,nominal,kategori,catatan."])
    }
  }

  const exportCsv = () => {
    const escape = (value: string) => /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value
    const header = "tanggal,jenis,nominal,kategori,dompet,dompet_tujuan,catatan"
    const lines = visibleTransactions.map((t) => [t.date, t.kind === "income" ? "pemasukan" : t.kind === "expense" ? "pengeluaran" : "transfer", String(t.amount), t.category, t.wallet || "", t.walletTo || "", t.note].map(escape).join(","))
    const blob = new Blob([[header, ...lines].join("\n")], { type: "text/csv;charset=utf-8" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url; a.download = `uangkuh-${localToday()}.csv`; a.click()
    URL.revokeObjectURL(url)
  }

  const reportFailure = (title: string) => (error: unknown) => {
    console.error(title, error)
    toast({ title, description: "Perubahan ditolak server dan dibatalkan.", variant: "destructive" })
  }

  // Penyimpanan tidak ditunggu: Firestore langsung menampilkan perubahannya,
  // dan saat offline promise-nya baru selesai setelah online lagi.
  const saveTransaction = (input: TransactionInput) => {
    if (!firebaseUser || !db || !form) return
    const ref = collection(db, "financeUsers", firebaseUser.uid, "transactions")
    const write = form.editing
      ? updateDoc(doc(ref, form.editing.id), { ...input, updatedAt: serverTimestamp() })
      : addDoc(ref, { ...input, source: "manual", createdAt: serverTimestamp(), updatedAt: serverTimestamp() })
    write.catch(reportFailure("Transaksi gagal disimpan"))
    if (!form.editing && input.kind === "expense") {
      setCategory(input.category)
      setPulse((current) => ({ id: (current?.id ?? 0) + 1, category: input.category }))
    }
    setMonthFilter(input.date.slice(0, 7))
    setForm(null)
    toast({ title: form.editing ? "Perubahan disimpan" : "Transaksi disimpan" })
  }

  const duplicate = (item: Transaction) => {
    if (!firebaseUser || !db) return
    const { id: _dupId, ...rest } = item
    addDoc(collection(db, "financeUsers", firebaseUser.uid, "transactions"), { ...rest, date: localToday(), source: "duplicate", createdAt: serverTimestamp(), updatedAt: serverTimestamp() })
      .catch(reportFailure("Transaksi gagal dicatat"))
    setMonthFilter(localToday().slice(0, 7))
    setForm(null)
    toast({ title: "Dicatat lagi untuk hari ini" })
  }

  const restore = (items: Transaction[]) => {
    if (!firebaseUser || !db) return
    const batch = writeBatch(db)
    const ref = collection(db, "financeUsers", firebaseUser.uid, "transactions")
    for (const { id, ...rest } of items) batch.set(doc(ref, id), { ...rest, updatedAt: serverTimestamp() })
    batch.commit().catch(reportFailure("Transaksi gagal dikembalikan"))
  }

  const deleteItems = (items: Transaction[]) => {
    if (!firebaseUser || !db) return
    const batch = writeBatch(db)
    for (const item of items) batch.delete(doc(db, "financeUsers", firebaseUser.uid, "transactions", item.id))
    batch.commit().catch(reportFailure("Transaksi gagal dihapus"))
    toast({
      title: `${items.length} transaksi dihapus`,
      action: <ToastAction altText="Urungkan penghapusan" onClick={() => restore(items)}>Urungkan</ToastAction>,
    })
  }

  const remove = (item: Transaction) => {
    if (!confirm("Hapus transaksi ini?")) return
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
    if (!selectedItems.length || !confirm(`Hapus ${selectedItems.length} transaksi terpilih?`)) return
    deleteItems(selectedItems)
    stopSelecting()
  }

  const isDefaultCategory = (item: Category) => DEFAULT_CATEGORIES.some(([name]) => name === item.name)

  const addCategory = (name: string, group: string) => {
    if (!firebaseUser || !db) return
    addDoc(collection(db, "financeUsers", firebaseUser.uid, "categories"), { name, group, createdAt: serverTimestamp() })
      .catch(reportFailure("Kategori gagal ditambahkan"))
  }

  const removeCategory = (item: Category) => {
    if (!firebaseUser || !db || isDefaultCategory(item)) return
    if (!confirm(`Hapus kategori ${item.name}?`)) return
    deleteDoc(doc(db, "financeUsers", firebaseUser.uid, "categories", item.id)).catch(reportFailure("Kategori gagal dihapus"))
    if (category === item.name) setCategory("Lainnya")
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
        <input ref={aiInput} className="hidden" type="file" aria-label="Impor foto atau PDF" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={(e) => { const file = e.target.files?.[0]; if (file) void extractFile(file); e.currentTarget.value = "" }} />
        <input ref={csvInput} className="hidden" type="file" aria-label="Impor CSV" accept=".csv,text/csv" onChange={(e) => { const file = e.target.files?.[0]; if (file) void importCsvFile(file); e.currentTarget.value = "" }} />

        {/* Hasil impor di paling atas, karena harus diperiksa sebelum tersimpan */}
        <div className="mx-auto max-w-6xl px-4 sm:px-8">
          <div className="space-y-3 py-4 empty:hidden" aria-live="polite">
            {extractError && <Notice tone="error" onClose={() => setExtractError("")}>{extractError}</Notice>}
            {importWarnings.length > 0 && <Notice onClose={() => setImportWarnings([])}>{importWarnings.map((w, i) => <p key={i}>{w}</p>)}</Notice>}
            {csvErrors.length > 0 && (
              <Notice tone="error" onClose={() => setCsvErrors([])}>
                <p className="font-semibold">Baris CSV yang dilewati</p>
                {csvErrors.slice(0, 20).map((w, i) => <p key={i}>{w}</p>)}
                {csvErrors.length > 20 && <p>Masih ada {csvErrors.length - 20} baris lain.</p>}
              </Notice>
            )}
            {skippedCount > 0 && <Notice onClose={() => setSkippedCount(0)}>{skippedCount} transaksi dilewati karena sudah pernah diimpor.</Notice>}
          </div>

          {drafts.length > 0 && (
            <section aria-labelledby="draf" className="pb-8 pt-4">
              <h2 id="draf" className="text-lg font-semibold">Periksa {drafts.length} transaksi dari {draftSource === "csv" ? "CSV" : "file"}</h2>
              <p className="mt-1 text-sm text-muted-foreground">Belum tersimpan. Betulkan yang salah, lalu simpan.</p>
              <ul className="mt-3 divide-y">
                {drafts.map((item, index) => (
                  <li key={index} className="grid grid-cols-2 gap-2 py-3 lg:grid-cols-[8.5rem_9rem_9.5rem_11rem_1fr_auto]">
                    <Select value={item.kind} onValueChange={(value) => updateDraft(index, "kind", value)}>
                      <SelectTrigger className="h-11 w-full" aria-label="Jenis"><SelectValue /></SelectTrigger>
                      <SelectContent className={uangkuhTheme}><SelectItem value="expense">Keluar</SelectItem><SelectItem value="income">Masuk</SelectItem><SelectItem value="transfer">Transfer</SelectItem></SelectContent>
                    </Select>
                    <Input className="h-11 font-semibold" aria-label="Nominal" inputMode="numeric" value={money(item.amount)} onChange={(e) => updateDraft(index, "amount", e.target.value)} />
                    <Input className="h-11" aria-label="Tanggal" type="date" value={item.date} onChange={(e) => updateDraft(index, "date", e.target.value)} />
                    <Select value={item.category} onValueChange={(value) => updateDraft(index, "category", value)}>
                      <SelectTrigger className="h-11 w-full" aria-label="Kategori"><SelectValue /></SelectTrigger>
                      <SelectContent className={uangkuhTheme}>{categoryOptions.map((c) => <SelectItem key={c.id} value={c.name}>{c.name}</SelectItem>)}</SelectContent>
                    </Select>
                    <div className="col-span-2 flex gap-2 lg:contents">
                      <div className="min-w-0 flex-1">
                        <Input className="h-11" aria-label="Catatan" value={item.note} onChange={(e) => updateDraft(index, "note", e.target.value)} placeholder="Toko atau catatan" />
                        {draftSource === "ai" && (item.confidence ?? 0.5) < 0.7 && <p className="mt-1 text-sm text-[color:var(--out)]">AI kurang yakin, cek lagi.</p>}
                      </div>
                      <Button variant="ghost" size="icon" className="h-11 w-11 shrink-0" aria-label="Hapus draf" onClick={() => clearDraft(index)}><X className="h-4 w-4" /></Button>
                    </div>
                  </li>
                ))}
              </ul>
              <Button onClick={saveDrafts} disabled={saving} className="mt-3 h-12 w-full px-6 sm:w-auto">{saving ? "Menyimpan…" : `Simpan ${drafts.length} transaksi`}</Button>
            </section>
          )}
        </div>

        <div className="border-b">
          <div className="mx-auto max-w-6xl px-4 pb-8 pt-4 sm:px-8 sm:pt-8">
            <div className="flex items-center justify-between gap-2">
              <div className="-ml-3 flex items-center">
                <Button variant="ghost" size="icon" className="h-11 w-11" aria-label="Bulan sebelumnya" onClick={() => setMonthFilter((m) => shiftMonth(m, -1))}><ChevronLeft className="h-5 w-5" /></Button>
                <span aria-live="polite" className="min-w-[8.5rem] text-center font-semibold">{formatMonth(monthFilter)}</span>
                <Button variant="ghost" size="icon" className="h-11 w-11" aria-label="Bulan berikutnya" onClick={() => setMonthFilter((m) => shiftMonth(m, 1))}><ChevronRight className="h-5 w-5" /></Button>
              </div>
              <div className="flex items-center gap-2">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" className="h-11 px-3" disabled={extracting}>
                      {extracting ? "Membaca file…" : <><MoreHorizontal className="h-5 w-5" /><span className="sr-only sm:not-sr-only">Impor dan lainnya</span></>}
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className={`${uangkuhTheme} w-64`}>
                    <DropdownMenuItem className="min-h-11" onSelect={() => aiInput.current?.click()}>Impor foto atau PDF mutasi</DropdownMenuItem>
                    <DropdownMenuItem className="min-h-11" onSelect={() => csvInput.current?.click()}>Impor file CSV</DropdownMenuItem>
                    <DropdownMenuItem className="min-h-11" disabled={!visibleTransactions.length} onSelect={exportCsv}>Ekspor {visibleTransactions.length} transaksi ke CSV</DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem className="min-h-11" onSelect={() => setCategoriesOpen(true)}>Atur kategori</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
                <Button className="hidden h-11 px-5 md:inline-flex" onClick={() => setForm({ editing: null })}>Catat transaksi</Button>
              </div>
            </div>

            <h1 className={`${styles.display} mt-6 text-[1.75rem] leading-[1.2] sm:text-[3rem]`}>
              {monthOut === 0 && monthIn === 0 ? (
                <>Belum ada uang masuk atau keluar di {formatMonth(monthFilter, { month: "long" })}.</>
              ) : (
                <>
                  <span className="block"><span className="text-[color:var(--in)]"><RollingMoney value={monthIn} /></span> masuk,</span>
                  <span className="block"><span className="text-[color:var(--out)]"><RollingMoney value={monthOut} /></span> keluar.</span>
                </>
              )}
            </h1>
            <p className="mt-3 max-w-prose text-muted-foreground">
              {monthIn >= monthOut ? "Sisa" : "Kurang"} bulan ini <strong className="font-semibold text-foreground">{money(Math.abs(monthIn - monthOut))}</strong>.
              {monthTransfer > 0 && <> Transfer antar dompet {money(monthTransfer)}.</>}{" "}
              {reachedLimit ? `Saldo dari ${TRANSACTION_LIMIT} transaksi terbaru` : "Saldo dari semua catatan"} {money(balance)}.
            </p>

            {spending.length > 0 && (
              <section aria-labelledby="ke-mana" className="mt-8">
                <h2 id="ke-mana" className="mb-3 text-lg font-semibold">Uangnya mengalir ke mana</h2>
                <MoneyFlow items={spending} selected={filterCategory} pulse={pulse} onSelect={toggleCategory} />
              </section>
            )}
            {earning.length > 0 && (
              <p className="mt-4 text-sm text-muted-foreground">
                Masuk dari{" "}
                {earning.map(([name, amount], i) => (
                  <span key={name}>
                    {i > 0 && ", "}
                    <button type="button" aria-pressed={filterCategory === name} onClick={() => toggleCategory(name)} className="rounded font-semibold text-[color:var(--in)] underline-offset-4 hover:underline aria-pressed:underline">{name} {money(amount)}</button>
                  </span>
                ))}
                .
              </p>
            )}
          </div>
        </div>

        <div className="mx-auto max-w-6xl px-4 sm:px-8">
          <div className="mt-8 grid gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,1fr)_17rem]">
            <section aria-labelledby="daftar" className="min-w-0">
              <div className="flex min-h-11 flex-wrap items-center justify-between gap-2">
                <h2 id="daftar" className="text-lg font-semibold">{allMonths ? "Transaksi semua bulan" : `Transaksi ${formatMonth(monthFilter, { month: "long" })}`}</h2>
                {selecting ? (
                  <div className="flex gap-1">
                    <Button variant="ghost" className="h-11 text-[color:var(--out)]" disabled={!selectedItems.length} onClick={removeSelected}>Hapus {selectedItems.length}</Button>
                    <Button variant="ghost" className="h-11" onClick={stopSelecting}>Selesai</Button>
                  </div>
                ) : (
                  visibleTransactions.length > 0 && <Button variant="ghost" className="-mr-4 h-11" onClick={() => setSelecting(true)}>Pilih</Button>
                )}
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-[1fr_11rem_10rem]">
                <Input type="search" aria-label="Cari transaksi" className="col-span-2 h-11 sm:col-span-1" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Cari catatan atau kategori" />
                <Select value={filterCategory} onValueChange={setFilterCategory}>
                  <SelectTrigger className="h-11 w-full" aria-label="Filter kategori"><SelectValue /></SelectTrigger>
                  <SelectContent className={uangkuhTheme}><SelectItem value="Semua">Semua kategori</SelectItem>{[...new Set([...categoryOptions.map((c) => c.name), ...transactions.map((t) => t.category)])].filter(Boolean).map((name) => <SelectItem key={name} value={name}>{name}</SelectItem>)}</SelectContent>
                </Select>
                <Select value={filterWallet} onValueChange={setFilterWallet}>
                  <SelectTrigger className="h-11 w-full" aria-label="Filter dompet"><SelectValue /></SelectTrigger>
                  <SelectContent className={uangkuhTheme}><SelectItem value="Semua">Semua dompet</SelectItem>{WALLETS.map((w) => <SelectItem key={w} value={w}>{w}</SelectItem>)}<SelectItem value="Tanpa dompet">Tanpa dompet</SelectItem></SelectContent>
                </Select>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-x-6">
                <Label className="flex min-h-11 items-center gap-2 font-normal"><input type="checkbox" className="h-4 w-4 accent-[hsl(var(--primary))]" checked={allMonths} onChange={(e) => setAllMonths(e.target.checked)} />Tampilkan semua bulan</Label>
                {filtering && <button type="button" className="min-h-11 rounded text-sm font-medium underline underline-offset-4" onClick={clearFilters}>Hapus filter</button>}
              </div>

              {days.length === 0 ? (
                <p className="py-10 text-muted-foreground">{filtering ? "Tidak ada transaksi yang cocok dengan filter ini." : "Belum ada transaksi. Catat satu, atau impor mutasi bank dari menu di atas."}</p>
              ) : (
                days.map((day) => (
                  <div key={day.date} className="mt-5">
                    <h3 className="border-b pb-2 text-sm text-muted-foreground">{dayLabel(day.date, allMonths)}</h3>
                    <ul>
                      {day.items.map((item) => {
                        const detail = [item.kind !== "transfer" && item.note ? item.category : "", walletLabel(item)].filter(Boolean).join(", ")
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
                                <span className="line-clamp-2 break-words font-medium">{item.note || (item.kind === "transfer" ? "Transfer" : item.category)}</span>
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
              {visibleTransactions.length > listLimit && <Button variant="outline" className="mt-4 h-11 w-full" onClick={() => setListLimit((n) => n + 50)}>Tampilkan {Math.min(50, visibleTransactions.length - listLimit)} lagi</Button>}
              {reachedLimit && <p className="mt-4 text-sm text-muted-foreground">Halaman ini memuat {TRANSACTION_LIMIT} transaksi terbaru, jadi bulan yang lebih lama bisa tidak lengkap.</p>}
            </section>
            <MonthHistory months={history} selected={monthFilter} onSelect={setMonthFilter} />
          </div>
        </div>

        <Button className="fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] left-4 right-4 z-10 h-14 text-base shadow-lg md:hidden" onClick={() => setForm({ editing: null })}><Plus className="h-5 w-5" />Catat transaksi</Button>

        {form && <TransactionDialog editing={form.editing} defaultCategory={category} categories={categoryOptions} onClose={() => setForm(null)} onSave={saveTransaction} onDuplicate={duplicate} onDelete={remove} />}
        {categoriesOpen && <CategoryDialog categories={categoryOptions} isDefault={isDefaultCategory} onAdd={addCategory} onRemove={removeCategory} onClose={() => setCategoriesOpen(false)} />}
      </main>
    </div>
  )
}

function Notice({ tone = "info", onClose, children }: { tone?: "info" | "error"; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className={`flex items-start gap-3 border-l-4 bg-[var(--raised)] py-1 pl-4 pr-1 text-sm ${tone === "error" ? "border-[color:var(--out)]" : "border-[color:var(--in)]"}`}>
      <div className="min-w-0 flex-1 break-words py-2.5">{children}</div>
      <Button variant="ghost" size="icon" className="h-11 w-11 shrink-0" aria-label="Tutup pemberitahuan" onClick={onClose}><X className="h-4 w-4" /></Button>
    </div>
  )
}

export default function UangkuhPage() { return <AdminGuard><UangkuhContent /></AdminGuard> }
