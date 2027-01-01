import test from "node:test"
import assert from "node:assert/strict"
import { loadTs } from "./load-ts.mjs"

const money = await loadTs("lib/trip-money.ts")
const { checkRequest } = await loadTs("lib/order-request.ts", money)
const input = { customerName: " Dewi ", phone: "0812 3456 7890", itemName: " Bag ", quantity: "2", link: "", note: " blue " }

test("a complete request is trimmed and ready to send", () => {
  assert.deepEqual(checkRequest(input), { request: { customerName: "Dewi", phone: "0812 3456 7890", itemName: "Bag", quantity: 2, link: "", note: "blue" } })
})

test("a link without https still works, other text is refused", () => {
  assert.equal(checkRequest({ ...input, link: "www.loft.co.jp/a" }).request.link, "https://www.loft.co.jp/a")
  for (const link of ["javascript:alert(1)", "blue one please", "ftp://a.jp/x"]) assert.ok(checkRequest({ ...input, link }).error, link)
})

test("missing or impossible values explain what to fix", () => {
  for (const wrong of [{ customerName: " " }, { phone: "123" }, { itemName: "" }, { quantity: "0" }, { quantity: "100" }, { quantity: "1.5" }, { quantity: "" }]) assert.ok(checkRequest({ ...input, ...wrong }).error, JSON.stringify(wrong))
})

test("the first mistake named is the first one in the form", () => {
  const empty = { customerName: "", phone: "", itemName: "", quantity: "", link: "x y", note: "" }
  assert.match(checkRequest(empty).error, /product/)
  assert.match(checkRequest({ ...empty, itemName: "Bag" }).error, /link/)
  assert.match(checkRequest({ ...empty, itemName: "Bag", link: "" }).error, /quantity/)
  assert.match(checkRequest({ ...empty, itemName: "Bag", link: "", quantity: "1" }).error, /name/)
})
