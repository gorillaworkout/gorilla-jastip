"use client"

import { useState } from "react"
import { Meter } from "@/components/uangkuh/meter"
import { formatMoney, type Product, type Trip } from "@/lib/trip-money"
import { shoppingGroups } from "@/lib/shopping"
import styles from "./trips.module.css"

interface ShoppingViewProps {
  trip: Trip
  products: Product[]
  photos: Record<string, string>
  onToggle: (product: Product) => void
  onEdit: (product: Product) => void
}

export function ShoppingView({ trip, products, photos, onToggle, onEdit }: ShoppingViewProps) {
  const [showBought, setShowBought] = useState(false)
  // Yang baru dicentang tetap terlihat, supaya salah ketuk bisa langsung dibatalkan
  const [justBought, setJustBought] = useState<string[]>([])
  const bought = products.filter((product) => product.isBought).length
  const groups = shoppingGroups(products.filter((product) => showBought || !product.isBought || justBought.includes(product.id)))

  if (!products.length) return <p className="py-10 text-muted-foreground">Products you add to this trip show up here as a checklist.</p>

  const toggle = (product: Product) => {
    if (!product.isBought) setJustBought((list) => [...list, product.id])
    onToggle(product)
  }

  return (
    <div className="pt-5">
      <p className="mb-2 font-semibold">{bought === products.length ? "Everything is bought." : `${bought} of ${products.length} bought`}</p>
      <Meter ratio={bought / products.length} color="var(--in)" />
      {groups.map((group) => (
        <section key={group.shop} className="mt-6">
          <h3 className="border-b pb-2 text-sm text-muted-foreground">{group.shop || "No shop yet"}</h3>
          <ul className="divide-y">
            {group.products.map((product) => (
              <li key={product.id} className="flex items-center gap-3 py-2">
                <label className="grid h-12 w-10 shrink-0 cursor-pointer place-items-center">
                  <input type="checkbox" className="h-6 w-6 accent-[hsl(var(--primary))]" checked={product.isBought} onChange={() => toggle(product)} aria-label={`${product.itemName} for ${product.customerName} bought`} />
                </label>
                <button type="button" aria-label={`Edit ${product.itemName}`} onClick={() => onEdit(product)} className="flex min-h-14 min-w-0 flex-1 items-center gap-3 rounded text-left outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring">
                  {photos[product.id] && <img src={photos[product.id]} alt="" className="h-14 w-14 shrink-0 rounded object-cover" />}
                  <span className="min-w-0 flex-1">
                    <span className={`block break-words font-medium ${product.isBought ? styles.bought : ""}`}>{product.itemName}</span>
                    <span className="block text-sm text-muted-foreground">{product.customerName}</span>
                    {product.notes && <span className="line-clamp-2 break-words text-sm text-muted-foreground">{product.notes}</span>}
                  </span>
                  <span className="shrink-0 text-right text-sm font-semibold">{product.itemPrice > 0 ? formatMoney(product.itemPrice, trip.currency) : "Add price"}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {bought > 0 && (
        <button type="button" className="mt-4 min-h-11 rounded font-medium underline underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-ring" onClick={() => { setShowBought((value) => !value); setJustBought([]) }}>
          {showBought ? "Hide bought products" : "Show bought products"}
        </button>
      )}
    </div>
  )
}
