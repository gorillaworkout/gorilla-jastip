import type { RequestInput } from "./jastip-data"
import { whatsappNumber } from "./trip-money"

export type RequestForm = Record<keyof RequestInput, string>

function cleanLink(text: string): string | null {
  const link = text.trim()
  if (!link) return ""
  if (/\s/.test(link)) return null
  const full = /^[a-z][a-z\d+.-]*:/i.test(link) ? link : `https://${link}`
  try {
    const url = new URL(full)
    return /^https?:$/.test(url.protocol) && url.hostname.includes(".") ? full.replace(/^https?:/i, (scheme) => scheme.toLowerCase()) : null
  } catch {
    return null
  }
}

export function checkRequest(form: RequestForm): { request: RequestInput; error?: undefined } | { error: string; request?: undefined } {
  const customerName = form.customerName.trim()
  const itemName = form.itemName.trim()
  const phone = form.phone.trim()
  const quantity = Number(form.quantity)
  const link = cleanLink(form.link)
  // Urutannya mengikuti urutan kolom di formulir
  if (!itemName) return { error: "Enter the product you want." }
  if (link === null) return { error: "Check the link. It should look like https://shop.com/product." }
  if (!form.quantity || !Number.isInteger(quantity) || quantity < 1 || quantity > 99) return { error: "The quantity must be between 1 and 99." }
  if (!customerName) return { error: "Enter your name." }
  if (!whatsappNumber(phone)) return { error: "Enter your full WhatsApp number, for example 0812 3456 7890." }
  return { request: { customerName, phone, itemName, quantity, link, note: form.note.trim() } }
}
