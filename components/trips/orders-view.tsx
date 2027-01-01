"use client"

import { useState } from "react"
import { ChevronDown, MessageCircle, Pencil, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { formatDate } from "@/components/uangkuh/shared"
import { plural } from "@/lib/plural"
import { formatMoney, type CustomerBalance, type Payment, type Product } from "@/lib/trip-money"

interface OrdersViewProps {
  customers: CustomerBalance[]
  onAdd: (customer: string) => void
  onEditProduct: (product: Product) => void
  onPay: (customer: CustomerBalance) => void
  onBill: (customer: CustomerBalance) => void
  onEditCustomer: (name: string) => void
  onDeletePayment: (payment: Payment) => void
}

const rupiah = (value: number) => formatMoney(Math.round(value))

function Status({ customer }: { customer: CustomerBalance }) {
  if (customer.due > 0) return <span className="text-[color:var(--near)]">{rupiah(customer.due)} unpaid</span>
  if (customer.credit > 0) return <span className="text-[color:var(--move)]">{rupiah(customer.credit)} extra</span>
  return <span className="text-[color:var(--in)]">{customer.total > 0 ? "Paid" : "No price yet"}</span>
}

export function OrdersView({ customers, onAdd, onEditProduct, onPay, onBill, onEditCustomer, onDeletePayment }: OrdersViewProps) {
  const [search, setSearch] = useState("")
  const [open, setOpen] = useState<string[]>([])
  const term = search.trim().toLowerCase()
  const visible = customers
    .filter((customer) => !term || customer.key.includes(term) || customer.products.some((product) => product.itemName.toLowerCase().includes(term)))
    .sort((a, b) => Number(b.due > 0) - Number(a.due > 0) || a.name.localeCompare(b.name))

  if (!customers.length) {
    return (
      <div className="py-10">
        <p className="text-lg font-semibold">No orders yet.</p>
        <p className="mt-1 max-w-prose text-muted-foreground">Add what a customer asked for. The price can wait until you are in the shop.</p>
        <Button className="mt-5 h-12 px-6 text-base" onClick={() => onAdd("")}><Plus className="h-5 w-5" />Add product</Button>
      </div>
    )
  }

  return (
    <>
      {customers.length > 4 && <Input type="search" aria-label="Search customers and products" placeholder="Search a customer or product" className="mt-4 h-11" value={search} onChange={(e) => setSearch(e.target.value)} />}
      <ul className="mt-2 divide-y">
        {visible.map((customer) => {
          const expanded = Boolean(term) || customers.length === 1 || open.includes(customer.key)
          return (
            <li key={customer.key} className="py-1">
              <button type="button" aria-expanded={expanded} onClick={() => setOpen((list) => list.includes(customer.key) ? list.filter((key) => key !== customer.key) : [...list, customer.key])} className="-mx-2 flex min-h-16 w-[calc(100%+1rem)] items-center gap-3 rounded px-2 py-2 text-left outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring">
                <span className="min-w-0 flex-1">
                  <span className="block break-words font-semibold">{customer.name}</span>
                  <span className="block text-sm text-muted-foreground">{plural(customer.products.length, "product")}, {rupiah(customer.total)}</span>
                </span>
                <span className="shrink-0 text-sm font-semibold"><Status customer={customer} /></span>
                <ChevronDown aria-hidden className={`h-4 w-4 shrink-0 transition-transform motion-reduce:transition-none ${expanded ? "rotate-180" : ""}`} />
              </button>
              {expanded && (
                <div className="mb-3 rounded-md bg-[var(--raised)] px-3 pb-3 pt-1">
                  <ul className="divide-y">
                    {customer.products.map((product) => {
                      const profit = product.sellingPrice - product.costInIDR
                      const detail = [!product.isBought && "To buy", product.isPaymentReceived && "marked paid", product.shop].filter(Boolean).join(", ")
                      return (
                        <li key={product.id}>
                          <button type="button" aria-label={`Edit ${product.itemName}`} onClick={() => onEditProduct(product)} className="flex min-h-14 w-full items-center gap-3 rounded py-2 text-left outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring">
                            <span className="min-w-0 flex-1">
                              <span className="block break-words">{product.itemName}</span>
                              {detail && <span className="block text-sm text-muted-foreground">{detail}</span>}
                            </span>
                            <span className="shrink-0 text-right">
                              <span className="block font-semibold">{product.sellingPrice > 0 ? rupiah(product.sellingPrice) : "No price yet"}</span>
                              {product.sellingPrice > 0 && <span className={`block text-sm ${profit < 0 ? "text-[color:var(--out)]" : "text-muted-foreground"}`}>{profit < 0 ? "loss" : "profit"} {rupiah(Math.abs(profit))}</span>}
                            </span>
                          </button>
                        </li>
                      )
                    })}
                    {customer.payments.map((payment) => (
                      <li key={payment.id} className="flex min-h-12 items-center gap-3 py-1 text-[color:var(--in)]">
                        <span className="min-w-0 flex-1 break-words text-sm">Paid {payment.date && formatDate(payment.date)}{payment.note && `, ${payment.note}`}</span>
                        <span className="shrink-0 font-semibold">{rupiah(payment.amount)}</span>
                        <Button variant="ghost" className="-mr-2 h-11 px-2 text-sm text-muted-foreground" aria-label={`Delete payment of ${rupiah(payment.amount)}`} onClick={() => onDeletePayment(payment)}>Delete</Button>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-2 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
                    <Button className="h-11" onClick={() => onPay(customer)}>Record payment</Button>
                    <Button variant="outline" className="h-11" onClick={() => onBill(customer)}><MessageCircle className="h-4 w-4" />WhatsApp bill</Button>
                    <Button variant="outline" className="h-11" onClick={() => onAdd(customer.name)}><Plus className="h-4 w-4" />Add product</Button>
                    <Button variant="outline" className="h-11" onClick={() => onEditCustomer(customer.name)}><Pencil className="h-4 w-4" />Edit customer</Button>
                  </div>
                </div>
              )}
            </li>
          )
        })}
      </ul>
      {visible.length === 0 && <p className="py-8 text-muted-foreground">No customer or product matches “{search.trim()}”.</p>}
    </>
  )
}
