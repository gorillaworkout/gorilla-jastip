"use client"

import { useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { MAX_DIGITS } from "./form-dialog"
import { WALLETS, categoryLabel, digits, localToday, money, walletName, type Category, type Kind, type Transaction, type TransactionInput } from "./shared"
import { uangkuhTheme } from "./theme"
import styles from "./uangkuh.module.css"

export const KINDS: { value: Kind; label: string; color: string }[] = [
  { value: "expense", label: "Out", color: "var(--out)" },
  { value: "income", label: "In", color: "var(--in)" },
  { value: "transfer", label: "Transfer", color: "var(--move)" },
]

const NOTES = [100, 50, 20, 10, 5, 2] as const

interface TransactionDialogProps {
  editing: Transaction | null
  preset?: Partial<TransactionInput>
  defaultCategory: string
  categories: Category[]
  onClose: () => void
  onSave: (input: TransactionInput) => void
  onDuplicate: (item: Transaction) => void
  onDelete: (item: Transaction) => void
}

// Dirender hanya saat terbuka, jadi isi form selalu mulai dari props terbaru.
export function TransactionDialog({ editing, preset, defaultCategory, categories, onClose, onSave, onDuplicate, onDelete }: TransactionDialogProps) {
  const initial = editing ?? preset
  const [kind, setKind] = useState<Kind>(initial?.kind ?? "expense")
  const [amount, setAmount] = useState(initial?.amount ? String(initial.amount) : "")
  const [category, setCategory] = useState(initial?.category ?? defaultCategory)
  const [date, setDate] = useState(initial?.date ?? localToday())
  const [note, setNote] = useState(initial?.note ?? "")
  const [wallet, setWallet] = useState(initial?.wallet ?? "")
  const [walletTo, setWalletTo] = useState(initial?.walletTo ?? "")
  const [error, setError] = useState("")
  const [added, setAdded] = useState<{ id: number; note: number }[]>([])
  const addedId = useRef(0)
  const kindIndex = KINDS.findIndex((k) => k.value === kind)

  const addNote = (n: number) => {
    setAmount(String(Number(amount) + n * 1000))
    const id = ++addedId.current
    setAdded((list) => [...list.slice(-5), { id, note: n }])
  }

  // Kategori transaksi lama bisa saja sudah dihapus dari daftar
  const categoryNames = [...new Set([...categories.map((c) => c.name), category])]

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (Number(amount) <= 0) return setError("The amount must be more than 0.")
    if (!date) return setError("Choose a date.")
    if (kind === "transfer" && wallet && wallet === walletTo) return setError("Choose two different wallets.")
    onSave({ kind, amount: Number(amount), category, date, note: note.trim(), wallet, walletTo: kind === "transfer" ? walletTo : "" })
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className={`${uangkuhTheme} max-h-[92dvh] overflow-y-auto sm:max-w-md`}>
        <DialogHeader className="text-left">
          <DialogTitle className="text-xl">{editing ? "Edit transaction" : "Add transaction"}</DialogTitle>
          <DialogDescription className="sr-only">Enter the amount, category, wallet, date and note.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div role="group" aria-label="Transaction type" className="relative grid grid-cols-3 rounded-md bg-[var(--raised)] p-1">
            <span aria-hidden className={styles.pill} style={{ transform: `translateX(${kindIndex * 100}%)`, backgroundColor: KINDS[kindIndex].color }} />
            {KINDS.map((k) => (
              <button
                key={k.value}
                type="button"
                aria-pressed={kind === k.value}
                onClick={() => setKind(k.value)}
                className={`relative h-10 rounded font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring ${kind === k.value ? "text-[color:var(--on-bright)]" : "text-muted-foreground hover:text-foreground"}`}
              >
                {k.label}
              </button>
            ))}
          </div>

          <div>
            <Label htmlFor="uang-nominal">Amount</Label>
            <Input
              id="uang-nominal"
              className="mt-1 h-14 text-2xl font-semibold md:text-2xl"
              inputMode="numeric"
              autoComplete="off"
              placeholder={money(0)}
              value={amount ? money(Number(amount)) : ""}
              onChange={(e) => setAmount(digits(e.target.value).slice(0, MAX_DIGITS))}
            />
            <div className="mt-2 grid grid-cols-3 gap-1.5 min-[360px]:grid-cols-6">
              {NOTES.map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-label={`Add ${n} thousand`}
                  onClick={() => addNote(n)}
                  className={`${styles.note} text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring`}
                  style={{ "--note": `var(--note-${n})` } as React.CSSProperties}
                >
                  {n}k
                  {added.filter((a) => a.note === n).map((a) => (
                    <span key={a.id} aria-hidden className={styles.added} onAnimationEnd={() => setAdded((list) => list.filter((x) => x.id !== a.id))}>+{n}k</span>
                  ))}
                </button>
              ))}
            </div>
            <div className="mt-1 flex min-h-8 items-center justify-between text-sm text-muted-foreground">
              <span>Tap a note to add it.</span>
              {amount && (
                <button type="button" className="rounded px-2 py-1 font-medium text-foreground underline underline-offset-4" onClick={() => setAmount("")}>
                  Clear
                </button>
              )}
            </div>
          </div>

          <div>
            <Label htmlFor="uang-catatan">Note</Label>
            <Input id="uang-catatan" className="mt-1 h-11" autoComplete="off" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Example: lunch" />
          </div>

          <div className="grid grid-cols-2 gap-3">
            {kind !== "transfer" && (
              <div className="min-w-0">
                <Label htmlFor="uang-kategori">Category</Label>
                <Select value={category} onValueChange={setCategory}>
                  <SelectTrigger id="uang-kategori" className="mt-1 h-11 w-full"><SelectValue /></SelectTrigger>
                  <SelectContent className={uangkuhTheme}>
                    {categoryNames.map((name) => <SelectItem key={name} value={name}>{categoryLabel(name)}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            )}
            <WalletSelect id="uang-dompet" label={kind === "transfer" ? "From wallet" : "Wallet"} value={wallet} onChange={setWallet} />
            {kind === "transfer" && <WalletSelect id="uang-dompet-tujuan" label="To wallet" value={walletTo} onChange={setWalletTo} />}
          </div>

          <div>
            <Label htmlFor="uang-tanggal">Date</Label>
            <Input id="uang-tanggal" className="mt-1 h-11" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>

          {error && <p role="alert" className="text-sm font-medium text-[color:var(--out)]">{error}</p>}

          <Button type="submit" className="h-12 w-full text-base">{editing ? "Save changes" : "Save transaction"}</Button>
          {editing && (
            <div className="grid grid-cols-2 gap-3">
              <Button type="button" variant="outline" className="h-11" onClick={() => onDuplicate(editing)}>Add again today</Button>
              <Button type="button" variant="outline" className="h-11 text-[color:var(--out)]" onClick={() => onDelete(editing)}>Delete</Button>
            </div>
          )}
        </form>
      </DialogContent>
    </Dialog>
  )
}

export function WalletSelect({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (value: string) => void }) {
  const wallets: string[] = [...new Set([...WALLETS, ...(value ? [value] : [])])]
  return (
    <div className="min-w-0">
      <Label htmlFor={id}>{label}</Label>
      <Select value={value || "none"} onValueChange={(v) => onChange(v === "none" ? "" : v)}>
        <SelectTrigger id={id} className="mt-1 h-11 w-full"><SelectValue /></SelectTrigger>
        <SelectContent className={uangkuhTheme}>
          <SelectItem value="none">No wallet</SelectItem>
          {wallets.map((w) => <SelectItem key={w} value={w}>{walletName(w)}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  )
}
