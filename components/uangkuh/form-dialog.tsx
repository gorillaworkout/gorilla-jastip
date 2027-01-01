"use client"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { digits, money } from "./shared"
import { uangkuhTheme } from "./theme"

export const MAX_DIGITS = 12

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

export function FormDialog({ title, description, error, submitLabel, onSubmit, onClose, onDelete, children }: FormDialogProps) {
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

export function MoneyField({ id, label, value, onChange }: FieldProps) {
  return (
    <div className="min-w-0">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} className="mt-1 h-11 font-semibold" inputMode="numeric" autoComplete="off" placeholder={money(0)} value={value ? money(Number(value)) : ""} onChange={(e) => onChange(digits(e.target.value).slice(0, MAX_DIGITS))} />
    </div>
  )
}

export function TextField({ id, label, value, onChange, ...input }: FieldProps & { type?: string; placeholder?: string; inputMode?: "numeric" | "decimal" | "tel"; list?: string; maxLength?: number; autoFocus?: boolean }) {
  return (
    <div className="min-w-0">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} className="mt-1 h-11" autoComplete="off" value={value} onChange={(e) => onChange(e.target.value)} {...input} />
    </div>
  )
}

export function ChoiceField({ id, label, value, onChange, options }: FieldProps & { options: { value: string; label: string }[] }) {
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
