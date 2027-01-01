"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { parseQuickEntry } from "./quick-entry"
import { localToday, type TransactionInput } from "./shared"

export function QuickEntryForm({ guessCategory, onEntry }: { guessCategory: (note: string) => string; onEntry: (input: TransactionInput) => void }) {
  const [text, setText] = useState("")
  const [failed, setFailed] = useState(false)

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const input = parseQuickEntry(text, localToday(), guessCategory)
    setFailed(!input)
    if (!input) return
    setText("")
    onEntry(input)
  }

  return (
    <form onSubmit={submit} className="mt-6 max-w-xl">
      <Label htmlFor="quick-entry">Type it in one line</Label>
      <div className="mt-1 flex gap-2">
        <Input id="quick-entry" className="h-12 min-w-0" autoComplete="off" enterKeyHint="done" maxLength={200} placeholder="coffee 25k cash" value={text} aria-describedby="quick-entry-help" onChange={(e) => { setText(e.target.value); setFailed(false) }} />
        <Button type="submit" variant="outline" className="h-12 shrink-0 px-5" disabled={!text.trim()}>Fill in</Button>
      </div>
      <p id="quick-entry-help" role={failed ? "alert" : undefined} className={`mt-1 text-sm ${failed ? "text-[color:var(--out)]" : "text-muted-foreground"}`}>
        {failed ? "Add an amount, for example 25k, 25rb or 25.000." : "You check it before it’s saved. Add a wallet, or start the amount with + for money in."}
      </p>
    </form>
  )
}
