"use client"

import { useState } from "react"
import { Calculator } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { HANDCARRY_RATES, waLink } from "@/lib/osaka-trip"

type Direction = "JP_TO_ID" | "ID_TO_JP"

const DIRECTION_LABELS: Record<Direction, string> = {
  JP_TO_ID: "Japan to Indonesia",
  ID_TO_JP: "Indonesia to Japan",
}

function formatNumber(n: number): string {
  return new Intl.NumberFormat("id-ID").format(n)
}

export default function FeeCalculator() {
  const [direction, setDirection] = useState<Direction>("JP_TO_ID")
  const [weight, setWeight] = useState("")
  const [kurs, setKurs] = useState("")

  const rate = direction === "JP_TO_ID" ? HANDCARRY_RATES.JP_TO_ID : HANDCARRY_RATES.ID_TO_JP
  const weightNum = parseFloat(weight.replace(",", "."))
  const kursNum = parseFloat(kurs.replace(",", "."))
  const validWeight = !isNaN(weightNum) && weightNum > 0
  const feeYen = validWeight ? Math.round(weightNum * rate) : null
  const feeRp = feeYen !== null && !isNaN(kursNum) && kursNum > 0 ? Math.round(feeYen * kursNum) : null

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-6">
      <div className="flex items-center gap-2">
        <Calculator className="h-5 w-5 text-blue-400" />
        <h3 className="text-lg font-bold text-white">Handcarry fee calculator</h3>
      </div>
      <p className="mt-1 text-sm text-slate-400">
        Calculate the handcarry fee per kg. This is the handcarry fee only and does not include the item price.
      </p>

      <div className="mt-4">
        <Label className="text-slate-300">Direction</Label>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {(["JP_TO_ID", "ID_TO_JP"] as Direction[]).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDirection(d)}
              className={
                "rounded-lg border px-3 py-2 text-sm font-medium transition-colors " +
                (direction === d
                  ? "border-blue-600 bg-blue-600 text-white"
                  : "border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-500")
              }
            >
              {DIRECTION_LABELS[d]}
            </button>
          ))}
        </div>
        <p className="mt-2 text-sm text-slate-400">
          Rate: {formatNumber(rate)} yen per kg for {DIRECTION_LABELS[direction]}.
        </p>
      </div>

      <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <Label htmlFor="fee-weight" className="text-slate-300">Weight (kg)</Label>
          <Input
            id="fee-weight"
            type="number"
            min="0"
            step="any"
            inputMode="decimal"
            placeholder="e.g. 2.5"
            value={weight}
            onChange={(e) => setWeight(e.target.value)}
            className="mt-1 bg-slate-950 border-slate-700 text-white"
          />
        </div>
        <div>
          <Label htmlFor="fee-kurs" className="text-slate-300">Yen to rupiah exchange rate (optional)</Label>
          <Input
            id="fee-kurs"
            type="number"
            min="0"
            step="any"
            inputMode="decimal"
            placeholder="e.g. 110, enter your own"
            value={kurs}
            onChange={(e) => setKurs(e.target.value)}
            className="mt-1 bg-slate-950 border-slate-700 text-white"
          />
        </div>
      </div>

      <div className="mt-4 rounded-lg border border-slate-700 bg-slate-950 p-4 space-y-1">
        {feeYen === null ? (
          <p className="text-sm text-slate-400">Enter the weight to see the handcarry fee.</p>
        ) : (
          <>
            <p className="text-sm text-slate-400">Handcarry fee</p>
            <p className="text-xl font-bold text-white">{formatNumber(feeYen)} yen</p>
            {feeRp !== null ? (
              <p className="text-sm text-slate-300">Estimate: Rp {formatNumber(feeRp)} (using the rate you entered).</p>
            ) : (
              <p className="text-sm text-slate-400">Enter the exchange rate above to see the rupiah estimate.</p>
            )}
          </>
        )}
      </div>

      <div className="mt-4 rounded-lg border border-slate-700 bg-slate-950 p-4">
        <p className="text-sm text-slate-300">
          Need us to check out an online purchase? The fee depends on the case and we agree it with you directly, so there is no fixed number here.
        </p>
        <Button className="bg-blue-600 hover:bg-blue-700 text-white mt-3" asChild>
          <a
            href={waLink("Hello, I would like to ask about the online checkout fee")}
            target="_blank"
            rel="noopener noreferrer"
          >
            Ask about the checkout fee on WhatsApp
          </a>
        </Button>
      </div>
    </div>
  )
}
