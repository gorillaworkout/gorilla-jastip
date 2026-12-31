"use client"

import { useState } from "react"
import { X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import type { Category } from "./shared"
import { uangkuhTheme } from "./theme"

interface CategoryDialogProps {
  categories: Category[]
  isDefault: (item: Category) => boolean
  onAdd: (name: string, group: string) => void
  onRemove: (item: Category) => void
  onClose: () => void
}

export function CategoryDialog({ categories, isDefault, onAdd, onRemove, onClose }: CategoryDialogProps) {
  const [name, setName] = useState("")
  const [group, setGroup] = useState("Lainnya")
  const [error, setError] = useState("")

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) return setError("Isi nama kategorinya.")
    if (categories.some((c) => c.name.toLowerCase() === trimmed.toLowerCase())) return setError(`Kategori ${trimmed} sudah ada.`)
    onAdd(trimmed, group.trim() || "Lainnya")
    setName("")
    setError("")
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className={`${uangkuhTheme} max-h-[92dvh] overflow-y-auto sm:max-w-md`}>
        <DialogHeader className="text-left">
          <DialogTitle className="text-xl">Kategori</DialogTitle>
          <DialogDescription>Kategori bawaan tidak bisa dihapus.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div><Label htmlFor="kategori-nama">Nama</Label><Input id="kategori-nama" className="mt-1 h-11" value={name} onChange={(e) => setName(e.target.value)} /></div>
            <div><Label htmlFor="kategori-grup">Grup</Label><Input id="kategori-grup" className="mt-1 h-11" value={group} onChange={(e) => setGroup(e.target.value)} /></div>
          </div>
          {error && <p role="alert" className="text-sm font-medium text-[color:var(--out)]">{error}</p>}
          <Button type="submit" className="h-11 w-full">Tambah kategori</Button>
        </form>
        <ul className="divide-y">
          {categories.map((item) => (
            <li key={item.id} className="flex min-h-11 items-center justify-between gap-3">
              <span>{item.name}{item.group !== item.name && <span className="ml-2 text-sm text-muted-foreground">{item.group}</span>}</span>
              {!isDefault(item) && <Button variant="ghost" size="icon" aria-label={`Hapus ${item.name}`} onClick={() => onRemove(item)}><X className="h-4 w-4" /></Button>}
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  )
}
