"use client"

import { plural } from "@/lib/plural"
import { Plane, Clock } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  OSAKA_TRIP,
  HANDCARRY_RATES,
  calculateDurationDays,
  useCountdown,
  useFeaturedTripVisible,
  waLink,
} from "@/lib/osaka-trip"

export default function OsakaTripCard({ variant = "dark" }: { variant?: "dark" | "light" }) {
  const visible = useFeaturedTripVisible()
  const countdown = useCountdown(OSAKA_TRIP.departureTargetISO)
  const duration = calculateDurationDays(OSAKA_TRIP.departureDate, OSAKA_TRIP.returnDate)
  const dark = variant === "dark"

  if (!visible) return null

  return (
    <div
      className={
        "rounded-xl border p-6 relative overflow-hidden " +
        (dark
          ? "border-blue-600/30 bg-gradient-to-br from-blue-600/10 to-indigo-600/10"
          : "border-blue-200 bg-white")
      }
    >
      {dark && (
        <div className="absolute top-0 right-0 w-32 h-32 bg-blue-600/20 rounded-full -translate-y-16 translate-x-16 blur-2xl" />
      )}
      <div className="relative z-10">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 bg-green-400 rounded-full animate-pulse" />
            <span className="text-sm font-medium text-green-400">Upcoming</span>
          </div>
          <div className="text-xs px-2 py-1 rounded-full text-blue-400 bg-blue-600/20">November 2026</div>
        </div>

        <div className="mb-4">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-full flex items-center justify-center bg-blue-600/20">
              <Plane className="w-5 h-5 text-blue-400" />
            </div>
            <div>
              <h3 className={"font-semibold " + (dark ? "text-white" : "text-slate-900")}>{OSAKA_TRIP.title}</h3>
              <p className={"text-sm " + (dark ? "text-slate-300" : "text-slate-600")}>{OSAKA_TRIP.route}</p>
            </div>
          </div>

          <div className="space-y-2 text-sm">
            <div className="flex items-center justify-between">
              <span className={dark ? "text-slate-400" : "text-slate-500"}>Departs:</span>
              <span className={"font-medium " + (dark ? "text-white" : "text-slate-900")}>{OSAKA_TRIP.departureLabel}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className={dark ? "text-slate-400" : "text-slate-500"}>Returns:</span>
              <span className={"font-medium " + (dark ? "text-white" : "text-slate-900")}>{OSAKA_TRIP.returnLabel}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className={dark ? "text-slate-400" : "text-slate-500"}>Duration:</span>
              <span className="font-medium text-blue-400">{plural(duration, "day")}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className={dark ? "text-slate-400" : "text-slate-500"}>Countdown:</span>
              <span className={"font-medium flex items-center gap-1 " + (dark ? "text-white" : "text-slate-900")}>
                <Clock className="h-4 w-4 text-blue-400" />
                {countdown.passed ? "Departed" : plural(countdown.days, "day") + " left"}
              </span>
            </div>
          </div>
        </div>

        <div className={"mb-3 text-sm " + (dark ? "text-slate-300" : "text-slate-600")}>
          Handcarry both ways. The fee is {HANDCARRY_RATES.JP_TO_ID} yen per kg from Japan to Indonesia and{" "}
          {HANDCARRY_RATES.ID_TO_JP} yen per kg from Indonesia to Japan.
        </div>
        <p className={"text-xs mb-4 " + (dark ? "text-slate-400" : "text-slate-500")}>{OSAKA_TRIP.slotNote}.</p>

        <Button className="bg-blue-600 hover:bg-blue-700 text-white w-full" asChild>
          <a
            href={waLink("Hello, I would like to ask about slots and order for the Osaka trip on 30 November 2026")}
            target="_blank"
            rel="noopener noreferrer"
          >
            Ask about slots and order
          </a>
        </Button>
      </div>
    </div>
  )
}
