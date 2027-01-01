import { Meter } from "@/components/uangkuh/meter"
import { expenseCategoryLabel } from "@/lib/expense-category"
import { plural } from "@/lib/plural"
import { expensesByCategory, formatMoney, tripPayback, type TripExpense, type TripSummary } from "@/lib/trip-money"

const rupiah = (value: number) => formatMoney(Math.round(value))

export function Payback({ summary, expenses }: { summary: TripSummary; expenses: TripExpense[] }) {
  const payback = tripPayback(summary)
  if (!payback) return null
  const categories = expensesByCategory(expenses)
  const covered = payback.left === 0
  return (
    <div className="grid gap-x-14 gap-y-8 md:grid-cols-2">
      <section aria-labelledby="payback">
        <h3 id="payback" className="text-lg font-semibold">{covered ? "Your jastip paid for this trip" : `Your jastip has covered ${payback.percent}% of this trip`}</h3>
        <div className="mt-3"><Meter ratio={payback.percent / 100} color={covered ? "var(--in)" : "var(--near)"} /></div>
        <dl className="mt-3 space-y-1">
          <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Profit from products</dt><dd className="font-semibold">{rupiah(summary.grossProfit)}</dd></div>
          <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Trip expenses</dt><dd className="font-semibold">{rupiah(summary.expenses)}</dd></div>
          <div className="flex justify-between gap-3 border-t pt-1"><dt>{covered ? "Left over for you" : "Still to cover"}</dt><dd className={`font-semibold ${covered ? "text-[color:var(--in)]" : "text-[color:var(--near)]"}`}>{rupiah(covered ? payback.extra : payback.left)}</dd></div>
        </dl>
        {payback.salesNeeded > 0 && <p className="mt-3 text-sm text-muted-foreground">You need about {rupiah(payback.salesNeeded)} more in sales to break even, at your current margin of {Math.round(summary.margin)}%.</p>}
        {summary.unpriced > 0 && <p className="mt-3 text-sm text-[color:var(--near)]">{plural(summary.unpriced, "product")} without a selling price, so this will change.</p>}
        <p className="mt-3 text-sm text-muted-foreground">
          {payback.capitalLeft > 0
            ? `In cash, customers have paid ${rupiah(summary.received)} of the ${rupiah(payback.capital)} that products and the trip cost you.`
            : `In cash, customers have paid back all ${rupiah(payback.capital)} that products and the trip cost you.`}
        </p>
      </section>
      <section aria-labelledby="trip-costs">
        <h3 id="trip-costs" className="text-lg font-semibold">What the trip costs</h3>
        <ul className="mt-3 space-y-3">
          {categories.map(([category, total]) => (
            <li key={category}>
              <p className="mb-1 flex justify-between gap-3"><span className="min-w-0 break-words">{expenseCategoryLabel(category)}</span><strong className="shrink-0 font-semibold">{rupiah(total)}</strong></p>
              <Meter ratio={total / (categories[0][1] || 1)} color="var(--near)" />
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
