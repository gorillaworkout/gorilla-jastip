"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { dueDate, firstRecurringMonth, type Budget, type Debt, type DebtInput, type Goal, type GoalInput, type Recurring, type RecurringInput } from "./plans"
import { categoryLabel, digits, formatDate, localToday, money, walletName, type Category, type Kind } from "./shared"
import { uangkuhTheme } from "./theme"
import { KINDS, MAX_DIGITS, WalletSelect } from "./transaction-dialog"

interface FormDialogProps {
  title: string
  description?: string
  error?: string
  submitLabel: string
  onSubmit: () => void
  onClose: () => void
  onDelete?: () => void
  children: React.ReactNode
}

function FormDialog({ title, description, error, submitLabel, onSubmit, onClose, onDelete, children }: FormDialogProps) {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className={`${uangkuhTheme} max-h-[92dvh] overflow-y-auto sm:max-w-md`}>
        <DialogHeader className="text-left">
          <DialogTitle className="text-xl">{title}</DialogTitle>
          <DialogDescription className={description ? "" : "sr-only"}>{description ?? title}</DialogDescription>
        </DialogHeader>
        <form onSubmit={(e) => { e.preventDefault(); onSubmit() }} className="space-y-4">
          {children}
          {error && <p role="alert" className="text-sm font-medium text-[color:var(--out)]">{error}</p>}
          <Button type="submit" className="h-12 w-full text-base">{submitLabel}</Button>
          {onDelete && <Button type="button" variant="outline" className="h-11 w-full text-[color:var(--out)]" onClick={onDelete}>Delete</Button>}
        </form>
      </DialogContent>
    </Dialog>
  )
}

interface FieldProps {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
}

function MoneyField({ id, label, value, onChange }: FieldProps) {
  return (
    <div className="min-w-0">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} className="mt-1 h-11 font-semibold" inputMode="numeric" autoComplete="off" placeholder={money(0)} value={value ? money(Number(value)) : ""} onChange={(e) => onChange(digits(e.target.value).slice(0, MAX_DIGITS))} />
    </div>
  )
}

function TextField({ id, label, value, onChange, ...input }: FieldProps & { type?: string; placeholder?: string; inputMode?: "numeric" }) {
  return (
    <div className="min-w-0">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} className="mt-1 h-11" autoComplete="off" value={value} onChange={(e) => onChange(e.target.value)} {...input} />
    </div>
  )
}

function ChoiceField({ id, label, value, onChange, options }: FieldProps & { options: { value: string; label: string }[] }) {
  return (
    <div className="min-w-0">
      <Label htmlFor={id}>{label}</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger id={id} className="mt-1 h-11 w-full"><SelectValue /></SelectTrigger>
        <SelectContent className={uangkuhTheme}>{options.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
      </Select>
    </div>
  )
}

const amountText = (value: number | undefined) => (value ? String(value) : "")

export function BudgetDialog({ categories, budgets, onSave, onClose }: { categories: Category[]; budgets: Budget[]; onSave: (values: Record<string, number>) => void; onClose: () => void }) {
  const names = [...new Set([...categories.map((c) => c.name), ...budgets.map((b) => b.category)])]
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(budgets.map((b) => [b.category, String(b.amount)])))
  return (
    <FormDialog title="Monthly budgets" description="Applies every month. Leave a category empty for no limit." submitLabel="Save budgets" onClose={onClose} onSubmit={() => onSave(Object.fromEntries(names.map((name) => [name, Number(values[name] || 0)])))}>
      <div className="grid gap-3 sm:grid-cols-2">
        {names.map((name, i) => <MoneyField key={name} id={`anggaran-${i}`} label={categoryLabel(name)} value={values[name] ?? ""} onChange={(v) => setValues((current) => ({ ...current, [name]: v }))} />)}
      </div>
    </FormDialog>
  )
}

export function WalletDialog({ name, balance, onSave, onClose }: { name: string; balance: number | null; onSave: (balance: number) => void; onClose: () => void }) {
  const [amount, setAmount] = useState(balance === null ? "" : String(Math.max(0, balance)))
  return (
    <FormDialog title={`${walletName(name)} balance`} description="Enter what’s in it now. After that, the balance follows the transactions you record." submitLabel="Save balance" onClose={onClose} onSubmit={() => onSave(Number(amount))}>
      <MoneyField id="dompet-saldo" label="Current balance" value={amount} onChange={setAmount} />
    </FormDialog>
  )
}

interface RecurringDialogProps {
  editing: Recurring | null
  categories: Category[]
  onSave: (input: RecurringInput) => void
  onDelete: (item: Recurring) => void
  onClose: () => void
}

export function RecurringDialog({ editing, categories, onSave, onDelete, onClose }: RecurringDialogProps) {
  const today = localToday()
  const [kind, setKind] = useState<Kind>(editing?.kind ?? "expense")
  const [note, setNote] = useState(editing?.note ?? "")
  const [amount, setAmount] = useState(amountText(editing?.amount))
  const [category, setCategory] = useState(editing?.category ?? "Tagihan")
  const [wallet, setWallet] = useState(editing?.wallet ?? "")
  const [walletTo, setWalletTo] = useState(editing?.walletTo ?? "")
  const [day, setDay] = useState(String(editing?.day ?? Number(today.slice(8))))
  const [error, setError] = useState("")
  const validDay = Number(day) >= 1 && Number(day) <= 31
  const start = editing?.start ?? firstRecurringMonth(Number(day), today)
  const names = [...new Set([...categories.map((c) => c.name), category])]

  const submit = () => {
    if (!note.trim()) return setError("Enter a name, for example Home internet.")
    if (!Number(amount)) return setError("The amount must be more than 0.")
    if (!validDay) return setError("The day must be between 1 and 31.")
    if (kind === "transfer" && wallet && wallet === walletTo) return setError("Choose two different wallets.")
    onSave({ kind, amount: Number(amount), category, note: note.trim(), wallet, walletTo: kind === "transfer" ? walletTo : "", day: Number(day), start })
  }

  return (
    <FormDialog title={editing ? "Edit recurring transaction" : "Add recurring transaction"} error={error} submitLabel="Save recurring" onSubmit={submit} onClose={onClose} onDelete={editing ? () => onDelete(editing) : undefined}>
      <TextField id="rutin-nama" label="Name" value={note} onChange={setNote} placeholder="Example: home internet" />
      <div className="grid grid-cols-2 gap-3">
        <MoneyField id="rutin-nominal" label="Amount" value={amount} onChange={setAmount} />
        <ChoiceField id="rutin-jenis" label="Type" value={kind} onChange={(v) => setKind(v as Kind)} options={KINDS} />
        {kind !== "transfer" && <ChoiceField id="rutin-kategori" label="Category" value={category} onChange={setCategory} options={names.map((n) => ({ value: n, label: categoryLabel(n) }))} />}
        <WalletSelect id="rutin-dompet" label={kind === "transfer" ? "From wallet" : "Wallet"} value={wallet} onChange={setWallet} />
        {kind === "transfer" && <WalletSelect id="rutin-dompet-tujuan" label="To wallet" value={walletTo} onChange={setWalletTo} />}
        <TextField id="rutin-tanggal" label="Day of the month" inputMode="numeric" value={day} onChange={(v) => setDay(digits(v).slice(0, 2))} />
      </div>
      {!editing && validDay && <p className="text-sm text-muted-foreground">Starts {formatDate(dueDate(start, Number(day)), { day: "numeric", month: "long", year: "numeric" })}. Nothing is recorded automatically. You confirm it each month.</p>}
    </FormDialog>
  )
}

export function GoalDialog({ editing, onSave, onDelete, onClose }: { editing: Goal | null; onSave: (input: GoalInput) => void; onDelete: (item: Goal) => void; onClose: () => void }) {
  const [name, setName] = useState(editing?.name ?? "")
  const [target, setTarget] = useState(amountText(editing?.target))
  const [saved, setSaved] = useState(amountText(editing?.saved))
  const [deadline, setDeadline] = useState(editing?.deadline ?? "")
  const [error, setError] = useState("")

  const submit = () => {
    if (!name.trim()) return setError("Enter a goal name.")
    if (!Number(target)) return setError("The goal must be more than 0.")
    onSave({ name: name.trim(), target: Number(target), saved: Number(saved), deadline: deadline.slice(0, 7) })
  }

  return (
    <FormDialog title={editing ? "Edit goal" : "Add goal"} error={error} submitLabel="Save goal" onSubmit={submit} onClose={onClose} onDelete={editing ? () => onDelete(editing) : undefined}>
      <TextField id="target-nama" label="Name" value={name} onChange={setName} placeholder="Example: Japan trip budget" />
      <div className="grid grid-cols-2 gap-3">
        <MoneyField id="target-nominal" label="Goal amount" value={target} onChange={setTarget} />
        <MoneyField id="target-terkumpul" label="Saved so far" value={saved} onChange={setSaved} />
      </div>
      <TextField id="target-batas" label="Target date (optional)" type="date" value={deadline.length === 7 ? `${deadline}-01` : deadline} onChange={setDeadline} />
    </FormDialog>
  )
}

const DIRECTIONS = [{ value: "lent", label: "They owe me" }, { value: "borrowed", label: "I owe them" }]

export function DebtDialog({ editing, onSave, onDelete, onClose }: { editing: Debt | null; onSave: (input: DebtInput, wallet: string) => void; onDelete: (item: Debt) => void; onClose: () => void }) {
  const [direction, setDirection] = useState<string>(editing?.direction ?? "lent")
  const [person, setPerson] = useState(editing?.person ?? "")
  const [amount, setAmount] = useState(amountText(editing?.amount))
  const [date, setDate] = useState(editing?.date ?? localToday())
  const [due, setDue] = useState(editing?.due ?? "")
  const [note, setNote] = useState(editing?.note ?? "")
  const [wallet, setWallet] = useState("")
  const [error, setError] = useState("")

  const submit = () => {
    if (!person.trim()) return setError("Enter the person’s name.")
    if (!Number(amount)) return setError("The amount must be more than 0.")
    if (!date) return setError("Choose a date.")
    onSave({ direction: direction as Debt["direction"], person: person.trim(), amount: Number(amount), date, due, note: note.trim() }, wallet)
  }

  return (
    <FormDialog title={editing ? "Edit debt" : "Add debt"} error={error} submitLabel="Save debt" onSubmit={submit} onClose={onClose} onDelete={editing ? () => onDelete(editing) : undefined}>
      <ChoiceField id="utang-arah" label="Who owes whom" value={direction} onChange={setDirection} options={DIRECTIONS} />
      <div className="grid grid-cols-2 gap-3">
        <TextField id="utang-orang" label="Person" value={person} onChange={setPerson} />
        <MoneyField id="utang-nominal" label="Amount" value={amount} onChange={setAmount} />
        <TextField id="utang-sejak" label="Since" type="date" value={date} onChange={setDate} />
        <TextField id="utang-tempo" label="Due date" type="date" value={due} onChange={setDue} />
      </div>
      <TextField id="utang-catatan" label="Note" value={note} onChange={setNote} />
      {!editing && (
        <div>
          <WalletSelect id="utang-dompet" label={direction === "lent" ? "Money came from wallet" : "Money went into wallet"} value={wallet} onChange={setWallet} />
          <p className="mt-1 text-sm text-muted-foreground">Choose a wallet to update its balance too. This doesn’t count as money in or out.</p>
        </div>
      )}
    </FormDialog>
  )
}

// Dipakai untuk menyetor ke target dan mencatat pembayaran utang
export function PaymentDialog({ title, description, walletLabel, suggested, max, submitLabel, onSave, onClose }: { title: string; description: string; walletLabel: string; suggested: number; max?: number; submitLabel: string; onSave: (amount: number, wallet: string) => void; onClose: () => void }) {
  const [amount, setAmount] = useState(amountText(suggested))
  const [wallet, setWallet] = useState("")
  const [error, setError] = useState("")

  const submit = () => {
    if (!Number(amount)) return setError("The amount must be more than 0.")
    if (max !== undefined && Number(amount) > max) return setError(`Only ${money(max)} is left to pay.`)
    onSave(Number(amount), wallet)
  }

  return (
    <FormDialog title={title} description={description} error={error} submitLabel={submitLabel} onSubmit={submit} onClose={onClose}>
      <MoneyField id="bayar-nominal" label="Amount" value={amount} onChange={setAmount} />
      <WalletSelect id="bayar-dompet" label={walletLabel} value={wallet} onChange={setWallet} />
    </FormDialog>
  )
}
