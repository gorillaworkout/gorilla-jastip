"use client"

import { Button } from "@/components/ui/button"
import { JastipProfit, type PeriodProfit } from "./jastip-profit"
import { Meter } from "./meter"
import { goalForecast, type Debt, type Goal, type Recurring } from "./plans"
import { RollingMoney } from "./rolling-money"
import { formatDate, formatMonth, money, plural, walletName, type Transaction } from "./shared"
import styles from "./uangkuh.module.css"
import type { Plans } from "./use-plans"

export interface WalletBalance {
  name: string
  balance: number | null
  stale: boolean
}

interface PlansViewProps {
  plans: Plans
  jastipReady: boolean
  wallets: WalletBalance[]
  transactions: Transaction[]
  today: string
  onEditWallet: (wallet: WalletBalance) => void
  onEditRecurring: (item: Recurring | null) => void
  onEditGoal: (item: Goal | null) => void
  onDeposit: (item: Goal) => void
  onEditDebt: (item: Debt | null) => void
  onPayDebt: (item: Debt) => void
  onRecordPeriod: (period: PeriodProfit) => void
  onSkipPeriod: (period: PeriodProfit) => void
}

const ROW_BUTTON = "min-w-0 flex-1 rounded py-1 text-left outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"

function Section({ id, title, action, onAction, children }: { id: string; title: string; action?: string; onAction?: () => void; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="min-w-0">
      <div className="flex min-h-11 items-center justify-between gap-3 border-b">
        <h2 id={id} className="text-lg font-semibold">{title}</h2>
        {action && <Button variant="ghost" className="-mr-3 h-11 px-3 text-[color:var(--in)]" onClick={onAction}>{action}</Button>}
      </div>
      {children}
    </section>
  )
}

export function PlansView(props: PlansViewProps) {
  const { plans, wallets, transactions, today } = props
  const known = wallets.filter((w) => w.balance !== null)
  const total = known.reduce((sum, w) => sum + (w.balance ?? 0), 0)
  const openDebts = plans.debts.filter((d) => d.paid < d.amount).sort((a, b) => (a.due || a.date).localeCompare(b.due || b.date))
  const settledDebts = plans.debts.filter((d) => d.paid >= d.amount)
  const owed = (direction: Debt["direction"]) => openDebts.filter((d) => d.direction === direction).reduce((sum, d) => sum + d.amount - d.paid, 0)

  return (
    <div className="mx-auto max-w-6xl px-4 pb-8 sm:px-8">
      <h1 className={`${styles.display} mt-6 text-[1.75rem] leading-[1.2] sm:text-[3rem]`}>
        {known.length ? <><span className="text-[color:var(--in)]"><RollingMoney value={total} /></span> <span className="inline-block">in {plural(known.length, "wallet")}.</span></> : "Start with your wallet balances."}
      </h1>

      <div className="mt-8 grid gap-x-16 gap-y-12 lg:grid-cols-2">
        <Section id="dompet" title="Wallets">
          <ul className="divide-y">
            {wallets.map((w) => (
              <li key={w.name} className="flex min-h-14 items-center justify-between gap-3 py-1">
                <span>
                  <span className="font-medium">{walletName(w.name)}</span>
                  {w.stale && <span className="block text-sm text-[color:var(--near)]">Older transactions aren’t loaded. Enter the balance again.</span>}
                </span>
                <span className="flex items-center gap-2">
                  {w.balance !== null && <span className={`font-semibold ${w.balance < 0 ? "text-[color:var(--out)]" : ""}`}><RollingMoney value={w.balance} /></span>}
                  <Button variant="ghost" className="-mr-3 h-11 px-3" aria-label={`${w.balance === null ? "Set balance" : "Adjust"} ${walletName(w.name)}`} onClick={() => props.onEditWallet(w)}>{w.balance === null ? "Set balance" : "Adjust"}</Button>
                </span>
              </li>
            ))}
          </ul>
        </Section>

        <Section id="target" title="Savings goals" action="Add goal" onAction={() => props.onEditGoal(null)}>
          {plans.goals.length === 0 && <p className="py-3 text-muted-foreground">No goals yet. For example, money for your next trip.</p>}
          <ul className="divide-y">
            {plans.goals.map((g) => {
              const f = goalForecast(g, transactions, today)
              return (
                <li key={g.id} className="py-3">
                  <div className="flex items-center gap-3">
                    <button type="button" className={ROW_BUTTON} aria-label={`Edit goal ${g.name}`} onClick={() => props.onEditGoal(g)}>
                      <span className="block break-words font-medium">{g.name}</span>
                      <span className="text-sm text-muted-foreground"><span className="font-semibold text-foreground"><RollingMoney value={g.saved} /></span> of {money(g.target)}</span>
                    </button>
                    <Button variant="outline" className="h-11" aria-label={`Add money to ${g.name}`} onClick={() => props.onDeposit(g)}>Add money</Button>
                  </div>
                  <div className="mt-2"><Meter ratio={g.saved / g.target} color="var(--in)" /></div>
                  <p className="mt-1.5 text-sm text-muted-foreground">
                    {f.remaining === 0 ? "Reached." : (
                      <>
                        {money(f.remaining)} to go.
                        {f.needed !== null && <> Save {money(f.needed)} a month until {formatMonth(g.deadline)}.</>}
                        {f.eta && <> At your average of {money(f.pace)} a month, you’ll reach it in {formatMonth(f.eta)}.</>}
                      </>
                    )}
                  </p>
                </li>
              )
            })}
          </ul>
        </Section>

        <Section id="rutin" title="Recurring transactions" action="Add recurring" onAction={() => props.onEditRecurring(null)}>
          {plans.recurring.length === 0 && <p className="py-3 text-muted-foreground">None yet. Add your salary, electricity, internet or instalments.</p>}
          <ul className="divide-y">
            {[...plans.recurring].sort((a, b) => a.day - b.day).map((r) => (
              <li key={r.id} className="flex min-h-14 items-center">
                <button type="button" className={`${ROW_BUTTON} flex items-center justify-between gap-3`} aria-label={`Edit recurring ${r.note}`} onClick={() => props.onEditRecurring(r)}>
                  <span className="min-w-0">
                    <span className="block break-words font-medium">{r.note}</span>
                    <span className="block text-sm text-muted-foreground">Day {r.day} of each month{r.wallet && `, ${walletName(r.wallet)}`}</span>
                  </span>
                  <span className={`shrink-0 font-semibold ${r.kind === "income" ? "text-[color:var(--in)]" : r.kind === "transfer" ? "text-[color:var(--move)]" : ""}`}>{r.kind === "income" ? "+" : ""}{money(r.amount)}</span>
                </button>
              </li>
            ))}
          </ul>
        </Section>

        <Section id="utang" title="Debts" action="Add debt" onAction={() => props.onEditDebt(null)}>
          {openDebts.length === 0 && <p className="py-3 text-muted-foreground">Nothing outstanding.</p>}
          {openDebts.length > 0 && (
            <p className="pt-3 text-sm text-muted-foreground">
              {owed("lent") > 0 && <>Others owe you <strong className="font-semibold text-[color:var(--in)]">{money(owed("lent"))}</strong>. </>}
              {owed("borrowed") > 0 && <>You owe <strong className="font-semibold text-[color:var(--out)]">{money(owed("borrowed"))}</strong>.</>}
            </p>
          )}
          <ul className="divide-y">
            {openDebts.map((d) => (
              <li key={d.id} className="flex items-center gap-3 py-3">
                <button type="button" className={ROW_BUTTON} aria-label={`Edit debt ${d.person}`} onClick={() => props.onEditDebt(d)}>
                  <span className="block break-words font-medium">{d.direction === "lent" ? `${d.person} owes you` : `You owe ${d.person}`}</span>
                  <span className="block text-sm text-muted-foreground">
                    <span className={`font-semibold ${d.direction === "lent" ? "text-[color:var(--in)]" : "text-[color:var(--out)]"}`}>{money(d.amount - d.paid)}</span>
                    {d.paid > 0 && <> of {money(d.amount)}</>}, since {formatDate(d.date, { day: "numeric", month: "short", year: "numeric" })}
                  </span>
                  {d.due && <span className={`block text-sm ${d.due < today ? "text-[color:var(--over)]" : "text-muted-foreground"}`}>{d.due < today ? "Was due" : "Due"} {formatDate(d.due)}</span>}
                </button>
                <Button variant="outline" className="h-11" aria-label={`Record payment ${d.person}`} onClick={() => props.onPayDebt(d)}>{d.direction === "lent" ? "Got paid" : "Pay"}</Button>
              </li>
            ))}
          </ul>
          {settledDebts.length > 0 && (
            <details className="mt-2 text-sm text-muted-foreground">
              <summary className="min-h-11 cursor-pointer py-3">{settledDebts.length} settled</summary>
              <ul>
                {settledDebts.map((d) => <li key={d.id}><button type="button" className="min-h-11 rounded hover:underline" onClick={() => props.onEditDebt(d)}>{d.person}, {money(d.amount)}</button></li>)}
              </ul>
            </details>
          )}
        </Section>

        <Section id="untung-jastip" title="Jastip profit to record">
          {props.jastipReady && <JastipProfit records={plans.jastip} today={today} onRecord={props.onRecordPeriod} onSkip={props.onSkipPeriod} />}
        </Section>
      </div>
    </div>
  )
}
