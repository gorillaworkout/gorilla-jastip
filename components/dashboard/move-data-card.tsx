"use client"

import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { hasDataToMove, moveOldData, type MoveResult } from "@/lib/move-data"
import { plural } from "@/lib/plural"

export function MoveDataCard({ onDone }: { onDone: () => void }) {
  const [needed, setNeeded] = useState(false)
  const [copying, setCopying] = useState(false)
  const [result, setResult] = useState<MoveResult | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let active = true
    hasDataToMove()
      .then((value) => { if (active) setNeeded(value) })
      .catch((error) => console.error("Could not check the old jastip data:", error))
    return () => { active = false }
  }, [])

  if (!needed) return null

  const copy = async () => {
    setCopying(true)
    setFailed(false)
    try {
      setResult(await moveOldData())
      onDone()
    } catch (error) {
      console.error("Could not copy the old jastip data:", error)
      setFailed(true)
    } finally {
      setCopying(false)
    }
  }

  return (
    <Card className="border-primary/40 shadow-sm">
      <CardHeader>
        <CardTitle className="text-lg">{result ? "Your jastip data is copied" : "Move your jastip data"}</CardTitle>
        <CardDescription aria-live="polite">
          {result
            ? `Copied ${plural(result.periods.copied, "period")}, ${plural(result.periodItems.copied, "product")}, ${plural(result.expenses.copied, "expense")} and ${plural(result.incomes.copied, "income entry", "income entries")}.`
            : "Your trips from before are still in the old shared storage. Copy them into your own workspace. The originals are kept as a backup."}
        </CardDescription>
      </CardHeader>
      {!result && (
        <CardContent className="space-y-3">
          {failed && <p role="alert" className="text-sm text-destructive">The copy did not finish. Check your connection and try again. Nothing is copied twice.</p>}
          <Button disabled={copying} onClick={() => void copy()}>{copying ? "Copying…" : "Copy my data"}</Button>
        </CardContent>
      )}
    </Card>
  )
}
