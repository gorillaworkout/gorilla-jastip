import type { Product } from "./trip-money"

export function shoppingGroups<T extends Pick<Product, "shop" | "itemName">>(products: T[]): { shop: string; products: T[] }[] {
  const groups = new Map<string, { shop: string; products: T[] }>()
  for (const product of products) {
    const shop = product.shop.trim()
    const key = shop.toLowerCase()
    if (!groups.has(key)) groups.set(key, { shop, products: [] })
    groups.get(key)!.products.push(product)
  }
  for (const group of groups.values()) group.products.sort((a, b) => a.itemName.localeCompare(b.itemName))
  return [...groups.values()].sort((a, b) => Number(!a.shop) - Number(!b.shop) || a.shop.localeCompare(b.shop))
}
