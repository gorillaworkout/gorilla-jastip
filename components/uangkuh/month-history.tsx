import { formatMonth, money } from "./shared"
import styles from "./uangkuh.module.css"

export interface MonthTotals {
  key: string
  income: number
  expense: number
}

interface MonthHistoryProps {
  months: MonthTotals[]
  selected: string
  onSelect: (month: string) => void
}

export function MonthHistory({ months, selected, onSelect }: MonthHistoryProps) {
  const max = Math.max(1, ...months.flatMap((m) => [m.income, m.expense]))

  return (
    <section aria-labelledby="riwayat-bulan">
      <h2 id="riwayat-bulan" className="text-lg font-semibold">Enam bulan terakhir</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        <span className="font-medium text-[color:var(--out)]">Merah muda keluar</span>,{" "}
        <span className="font-medium text-[color:var(--in)]">biru masuk</span>. Transfer tidak dihitung.
      </p>
      <ul className="mt-3">
        {months.map((m) => (
          <li key={m.key}>
            <button
              type="button"
              aria-pressed={selected === m.key}
              aria-label={`${formatMonth(m.key)}, keluar ${money(m.expense)}, masuk ${money(m.income)}`}
              onClick={() => onSelect(m.key)}
              className={`grid w-full grid-cols-[2.75rem_1fr] items-center gap-3 rounded px-2 py-2 text-left outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring ${selected === m.key ? "bg-accent font-semibold" : ""}`}
            >
              <span>{formatMonth(m.key, { month: "short" })}</span>
              <span className="space-y-1">
                <span className={`${styles.bar} bg-[var(--out)]`} style={{ width: `${(m.expense / max) * 100}%` }} />
                <span className={`${styles.bar} bg-[var(--in)]`} style={{ width: `${(m.income / max) * 100}%` }} />
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
