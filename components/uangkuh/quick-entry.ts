import type { TransactionInput } from "./shared"

const UNITS: Record<string, number> = { rb: 1e3, ribu: 1e3, k: 1e3, jt: 1e6, juta: 1e6 }
const AMOUNT = /(^|\s)(\+)?(?:rp\.?\s*)?(\d[\d.,]*)\s*(rb|ribu|k|jt|juta)?(?=[.,;!]*(?:\s|$))/gi
const MAX = 999_999_999_999

const WALLET_WORDS: [string, RegExp][] = [
  ["BCA", /(^|\s)bca(?=[\s.,;!]|$)/i],
  ["Jenius", /(^|\s)jenius(?=\s|$)/i],
  ["Tunai", /(^|\s)(tunai|cash)(?=\s|$)/i],
  ["E-Wallet", /(^|\s)(e-?wallet|gopay|ovo|shopeepay)(?=\s|$)/i],
]
const YESTERDAY = /(^|\s)(kemarin|yesterday)(?=\s|$)/i
const TODAY = /(^|\s)(hari ini|today)(?=\s|$)/i
const INCOME = /(^|\s)(gaji|salary|bonus|thr|honor|dividen|dividend)(?=\s|$)/i

const tidy = (text: string) => text.replace(/\s+[.,;!]+(?=\s|$)/g, " ").replace(/\s+/g, " ").trim()

function toNumber(text: string, unit: string | undefined): number {
  const clean = text.replace(/[.,]+$/, "")
  // Dengan satuan, "1.5jt" berarti satu setengah; tanpa satuan, titik adalah ribuan
  // "1.500rb" berarti seribu lima ratus ribu
  const thousands = /^(rb|ribu|k)$/i.test(unit ?? "") && /^[1-9]\d{0,2}([.,]\d{3})+$/.test(clean)
  if (unit && !thousands) return Math.round(Number(clean.replace(",", ".")) * UNITS[unit.toLowerCase()])
  return Number(clean.replace(/[.,]00$/, "").replace(/[.,]/g, "")) * (thousands ? 1e3 : 1)
}

const dayBefore = (date: string) => new Date(Date.parse(`${date}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10)

export function parseQuickEntry(text: string, today: string, guessCategory: (note: string) => string): TransactionInput | null {
  // Angka panjang berawalan 0 adalah nomor telepon atau rekening
  const found = [...text.matchAll(AMOUNT)].filter((match) => !/^0\d{5,}$/.test(match[3])).map((match) => ({ match, unit: match[4], marked: Boolean(match[4] || match[2] || /rp/i.test(match[0])), amount: toNumber(match[3], match[4]) }))
  // "2 kopi 30rb": yang bersatuan menang, lalu angka terbesar
  const best = found.sort((a, b) => Number(b.marked) - Number(a.marked) || b.amount - a.amount)[0]
  if (!best || !(best.amount > 0) || best.amount > MAX) return null

  const { match } = best
  let note = `${text.slice(0, match.index)} ${text.slice(match.index! + match[0].length)}`
  const wallet = WALLET_WORDS.find(([, word]) => word.test(note))
  if (wallet) note = note.replace(wallet[1], " ")
  const date = YESTERDAY.test(note) ? dayBefore(today) : today
  note = tidy(note.replace(YESTERDAY, " ").replace(TODAY, " "))
  const income = Boolean(match[2]) || INCOME.test(note)
  return { kind: income ? "income" : "expense", amount: best.amount, category: income ? "Pendapatan" : guessCategory(note), date, note, wallet: wallet?.[0] ?? "", walletTo: "" }
}
