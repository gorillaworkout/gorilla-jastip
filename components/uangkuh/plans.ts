import { shiftMonth, type Kind, type Transaction } from "./shared"

export interface Budget {
  id: string
  category: string
  amount: number
}

// Saldo dihitung dari `base` ditambah transaksi sejak tanggal `since`, supaya tetap
// benar walau halaman hanya memuat sebagian transaksi lama.
export interface WalletBase {
  id: string
  name: string
  base: number
  since: string
}

export interface RecurringInput {
  kind: Kind
  amount: number
  category: string
  note: string
  wallet: string
  walletTo: string
  day: number
  start: string
}

export interface Recurring extends RecurringInput {
  id: string
  skipped?: string[]
}

export interface GoalInput {
  name: string
  target: number
  saved: number
  deadline: string
}

export interface Goal extends GoalInput {
  id: string
}

export interface DebtInput {
  person: string
  direction: "lent" | "borrowed"
  amount: number
  date: string
  due: string
  note: string
}

export interface Debt extends DebtInput {
  id: string
  paid: number
}

export type BudgetLevel = "ok" | "near" | "over"

const NEAR_LIMIT = 0.8
const DUE_MONTHS = 3
const PACE_MONTHS = 3
const MAX_FORECAST_MONTHS = 600

const monthIndex = (month: string) => {
  const [year, m] = month.split("-").map(Number)
  return year * 12 + m - 1
}

const daysInMonth = (month: string) => {
  const [year, m] = month.split("-").map(Number)
  return new Date(year, m, 0).getDate()
}

// Tanggal 31 di bulan yang lebih pendek jatuh di hari terakhir bulan itu
export const dueDate = (month: string, day: number) =>
  `${month}-${String(Math.min(day, daysInMonth(month))).padStart(2, "0")}`

export const firstRecurringMonth = (day: number, today: string) => {
  const month = today.slice(0, 7)
  return dueDate(month, day) < today ? shiftMonth(month, 1) : month
}

export function walletNet(name: string, transactions: Transaction[], since: string, today: string) {
  let net = 0
  for (const t of transactions) {
    if (t.date < since || t.date > today) continue
    if (t.wallet === name) net += t.kind === "income" ? t.amount : -t.amount
    if (t.kind === "transfer" && t.walletTo === name) net += t.amount
  }
  return net
}

export function budgetStatus(spent: number, amount: number, month: string, today: string) {
  const left = amount - spent
  const level: BudgetLevel = left < 0 ? "over" : spent >= amount * NEAR_LIMIT ? "near" : "ok"
  const daysLeft = daysInMonth(month) - Number(today.slice(8)) + 1
  return {
    left,
    level,
    ratio: Math.min(1, spent / amount),
    perDay: month === today.slice(0, 7) && left > 0 && daysLeft > 1 ? Math.floor(left / daysLeft) : null,
  }
}

export interface DueItem {
  item: Recurring
  month: string
  date: string
}

export function dueRecurring(items: Recurring[], transactions: Transaction[], today: string): DueItem[] {
  const recorded = new Set(transactions.filter((t) => t.recurringId).map((t) => `${t.recurringId}|${t.recurringMonth}`))
  const current = today.slice(0, 7)
  const due: DueItem[] = []
  for (const item of items) {
    for (let i = DUE_MONTHS - 1; i >= 0; i--) {
      const month = shiftMonth(current, -i)
      const date = dueDate(month, item.day)
      if (month < item.start || date > today || item.skipped?.includes(month) || recorded.has(`${item.id}|${month}`)) continue
      due.push({ item, month, date })
    }
  }
  return due.sort((a, b) => a.date.localeCompare(b.date))
}

export function goalForecast(goal: Goal, transactions: Transaction[], today: string) {
  const current = today.slice(0, 7)
  const remaining = Math.max(0, goal.target - goal.saved)
  const needed = remaining && goal.deadline >= current
    ? Math.ceil(remaining / (monthIndex(goal.deadline) - monthIndex(current) + 1))
    : null

  const windowStart = shiftMonth(current, 1 - PACE_MONTHS)
  const deposits = transactions.filter((t) => t.goalId === goal.id && t.date.slice(0, 7) >= windowStart && t.date <= today)
  let pace = 0
  let eta: string | null = null
  if (deposits.length) {
    const first = deposits.reduce((min, t) => (t.date < min ? t.date : min), today).slice(0, 7)
    pace = deposits.reduce((sum, t) => sum + t.amount, 0) / (monthIndex(current) - monthIndex(first) + 1)
    const months = Math.ceil(remaining / pace)
    if (remaining && months <= MAX_FORECAST_MONTHS) eta = shiftMonth(current, months)
  }
  return { remaining, needed, pace: Math.round(pace), eta }
}
