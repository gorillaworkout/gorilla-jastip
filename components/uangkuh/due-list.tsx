import { Button } from "@/components/ui/button"
import type { DueItem } from "./plans"
import { categoryLabel, formatDate, money } from "./shared"

interface DueListProps {
  items: DueItem[]
  onRecord: (due: DueItem) => void
  onSkip: (due: DueItem) => void
}

export function DueList({ items, onRecord, onSkip }: DueListProps) {
  return (
    <section aria-labelledby="jatuh-tempo" className="mt-8 border-l-4 border-[color:var(--near)] bg-[var(--raised)] px-4 py-3">
      <h2 id="jatuh-tempo" className="text-lg font-semibold">Recurring items to record</h2>
      <ul className="divide-y">
        {items.map((due) => (
          <li key={`${due.item.id}-${due.month}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2">
            <span className="min-w-[10rem] flex-1">
              <span className="block break-words font-medium">{due.item.note || categoryLabel(due.item.category)}</span>
              <span className="block text-sm text-muted-foreground">{money(due.item.amount)} {due.item.kind === "income" ? "in" : due.item.kind === "transfer" ? "transfer" : "out"}, {formatDate(due.date)}</span>
            </span>
            <span className="flex gap-2">
              <Button variant="ghost" className="h-11" aria-label={`Skip ${due.item.note || categoryLabel(due.item.category)} ${formatDate(due.date)}`} onClick={() => onSkip(due)}>Skip</Button>
              <Button className="h-11" aria-label={`Record ${due.item.note || categoryLabel(due.item.category)} ${formatDate(due.date)}`} onClick={() => onRecord(due)}>Record</Button>
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}
