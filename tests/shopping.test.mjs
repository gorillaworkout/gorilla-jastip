import test from "node:test"
import assert from "node:assert/strict"
import { loadTs } from "./load-ts.mjs"

test("shopping is grouped by shop, products without a shop last, ticking keeps the order", async () => {
  const { shoppingGroups } = await loadTs("lib/shopping.ts")
  const item = (itemName, shop, isBought = false) => ({ itemName, shop, isBought })
  const groups = shoppingGroups([item("C", ""), item("B", "Loft"), item("A", "loft "), item("D", "Don Quijote"), item("0", "Loft", true)])
  assert.deepEqual(groups.map((g) => [g.shop, g.products.map((p) => p.itemName)]), [["Don Quijote", ["D"]], ["Loft", ["0", "A", "B"]], ["", ["C"]]])
})
