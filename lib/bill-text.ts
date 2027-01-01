export type BillLanguage = "en" | "id"

export interface BillInput {
  kind: "bill" | "reminder"
  language: BillLanguage
  customer: string
  trip: string
  products: { itemName: string; sellingPrice: number }[]
  total: number
  paid: number
  due: number
  seller: string
  paymentInfo: string
}

const rupiah = (amount: number) => `Rp ${new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 }).format(amount)}`

// Pesan ini dibaca pelanggan, jadi penjual bisa memilih bahasanya
const WORDS = {
  en: {
    bill: (customer: string, trip: string) => `Hi ${customer}, here is your bill for ${trip}.`,
    reminder: (customer: string, due: string, trip: string) => `Hi ${customer}, a reminder that ${due} is still open for ${trip}.`,
    total: "Total", paid: "Paid", due: "Left to pay", done: "Paid in full", later: "price to follow", thanks: "Thank you",
  },
  id: {
    bill: (customer: string, trip: string) => `Halo ${customer}, berikut tagihan untuk ${trip}.`,
    reminder: (customer: string, due: string, trip: string) => `Halo ${customer}, mengingatkan masih ada sisa ${due} untuk ${trip}.`,
    total: "Total", paid: "Sudah dibayar", due: "Sisa", done: "Lunas", later: "harga menyusul", thanks: "Terima kasih",
  },
}

export function billText(input: BillInput): string {
  const words = WORDS[input.language]
  const closing = input.seller ? `${words.thanks},\n${input.seller}` : words.thanks
  const payment = input.due > 0 ? input.paymentInfo.trim() : ""
  const unpriced = input.products.some((p) => p.sellingPrice <= 0)
  const status = input.due > 0 ? `*${words.due}: ${rupiah(input.due)}*` : unpriced ? "" : `*${words.done}*`
  const parts =
    input.kind === "reminder"
      ? [words.reminder(input.customer, rupiah(input.due), input.trip)]
      : [
          words.bill(input.customer, input.trip),
          input.products.map((p, i) => `${i + 1}. ${p.itemName}: ${p.sellingPrice > 0 ? rupiah(p.sellingPrice) : words.later}`).join("\n"),
          [
            ...(input.total > 0 ? [`${words.total}: ${rupiah(input.total)}`] : []),
            ...(input.paid > 0 ? [`${words.paid}: ${rupiah(input.paid)}`] : []),
            status,
          ].filter(Boolean).join("\n"),
        ]
  return [...parts, payment, closing].filter(Boolean).join("\n\n")
}
