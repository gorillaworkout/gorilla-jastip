import { Button } from "@/components/ui/button"
import { Meter } from "./meter"
import { budgetStatus, type Budget, type BudgetLevel } from "./plans"
import { categoryLabel, money } from "./shared"

const LEVEL_COLOR: Record<BudgetLevel, string> = { ok: "var(--in)", near: "var(--near)", over: "var(--over)" }

interface BudgetPanelProps {
  budgets: Budget[]
  spent: Map<string, number>
  month: string
  today: string
  onEdit: () => void
}

export function BudgetPanel({ budgets, spent, month, today, onEdit }: BudgetPanelProps) {
  if (!budgets.length) {
    return (
      <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 text-muted-foreground">
        <p>Set a limit per category to see how much you can still spend each day.</p>
        <Button variant="outline" className="h-11 text-foreground" onClick={onEdit}>Set budgets</Button>
      </div>
    )
  }

  return (
    <section aria-labelledby="anggaran" className="mt-8">
      <div className="flex min-h-11 items-center justify-between">
        <h2 id="anggaran" className="text-lg font-semibold">Monthly budgets</h2>
        <Button variant="ghost" className="-mr-4 h-11" onClick={onEdit}>Edit</Button>
      </div>
      <ul className="mt-2 grid gap-x-12 gap-y-5 sm:grid-cols-2">
        {budgets.map((b) => {
          const used = spent.get(b.category) ?? 0
          const { left, level, ratio, perDay } = budgetStatus(used, b.amount, month, today)
          return (
            <li key={b.id}>
              <div className="mb-1.5 flex flex-wrap justify-between gap-x-3">
                <span className="font-medium">{categoryLabel(b.category)}</span>
                <span className="text-sm text-muted-foreground"><span className="font-semibold text-foreground">{money(used)}</span> of {money(b.amount)}</span>
              </div>
              <Meter ratio={ratio} color={LEVEL_COLOR[level]} />
              <p className="mt-1.5 text-sm text-muted-foreground">
                {left < 0 ? <span className="text-[color:var(--over)]">{money(-left)} over budget</span> : <>{money(left)} left</>}
                {perDay !== null && <>, {money(perDay)} a day until the end of the month</>}
              </p>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
