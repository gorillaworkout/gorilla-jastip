import { RollingMoney } from "@/components/uangkuh/rolling-money"
import theme from "@/components/uangkuh/uangkuh.module.css"
import { plural } from "@/lib/plural"
import { formatMoney, tripPayback, type TripSummary } from "@/lib/trip-money"
import styles from "./trips.module.css"

export function TripFigures({ summary }: { summary: TripSummary }) {
  const loss = summary.netProfit < 0
  const payback = tripPayback(summary)
  const base = Math.max(summary.sales, summary.cost + summary.expenses, 1)
  const parts = [
    { label: "Products cost", value: summary.cost, color: "var(--move)" },
    { label: "Trip expenses", value: summary.expenses, color: "var(--near)" },
    { label: "Profit", value: Math.max(0, summary.netProfit), color: "var(--in)" },
  ]
  return (
    <section aria-label="Trip result">
      <p className={`${theme.display} text-[1.75rem] leading-[1.2] sm:text-[2.75rem]`}>
        <span className={loss ? "text-[color:var(--out)]" : "text-[color:var(--in)]"}><RollingMoney value={Math.round(Math.abs(summary.netProfit))} /></span>{" "}
        {loss ? "loss" : "profit"}
      </p>
      <p className="mt-1 text-muted-foreground">From {formatMoney(Math.round(summary.sales))} in sales, after products and trip expenses.{payback && (payback.left > 0 ? ` Your jastip covers ${payback.percent}% of the trip.` : " Your jastip paid for the trip.")}{summary.unpriced > 0 && ` ${plural(summary.unpriced, "product")} without a selling price yet.`}</p>
      <div aria-hidden className={`${styles.split} mt-5`}>
        {parts.filter((part) => part.value > 0).map((part) => <span key={part.label} style={{ width: `calc(${(part.value / base) * 100}% - 3px)`, backgroundColor: part.color }} />)}
      </div>
      <dl className="mt-3 flex flex-wrap gap-x-8 gap-y-2 text-sm">
        {parts.slice(0, 2).map((part) => (
          <div key={part.label} className="flex items-center gap-2">
            <span aria-hidden className="h-3 w-3 rounded-sm" style={{ backgroundColor: part.color }} />
            <dt className="text-muted-foreground">{part.label}</dt>
            <dd className="font-semibold">{formatMoney(Math.round(part.value))}</dd>
          </div>
        ))}
        <div className="flex gap-2"><dt className="text-muted-foreground">Received</dt><dd className="font-semibold">{formatMoney(Math.round(summary.received))}</dd></div>
        <div className="flex gap-2"><dt className="text-muted-foreground">Still unpaid</dt><dd className={`font-semibold ${summary.unpaid > 0 ? "text-[color:var(--near)]" : ""}`}>{formatMoney(Math.round(summary.unpaid))}</dd></div>
      </dl>
    </section>
  )
}
