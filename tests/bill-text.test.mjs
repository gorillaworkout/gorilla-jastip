import test from "node:test"
import assert from "node:assert/strict"
import { loadTs } from "./load-ts.mjs"

const { billText } = await loadTs("lib/bill-text.ts")
const base = { customer: "Dewi", trip: "Tokyo March", products: [{ itemName: "Bag", sellingPrice: 1500000 }, { itemName: "Snack", sellingPrice: 100000 }], total: 1600000, paid: 600000, due: 1000000, seller: "Jastip Ana", paymentInfo: "Transfer to Ana", kind: "bill" }
const plain = (text) => text.replace(/\u00a0/g, " ")

test("the bill lists products, what was paid and what is left", () => {
  assert.equal(plain(billText({ ...base, language: "en" })), "Hi Dewi, here is your bill for Tokyo March.\n\n1. Bag: Rp 1.500.000\n2. Snack: Rp 100.000\n\nTotal: Rp 1.600.000\nPaid: Rp 600.000\n*Left to pay: Rp 1.000.000*\n\nTransfer to Ana\n\nThank you,\nJastip Ana")
})

test("a paid bill says so and leaves out the payment details", () => {
  const text = billText({ ...base, paid: 1600000, due: 0, language: "en" })
  assert.match(text, /\*Paid in full\*/)
  assert.doesNotMatch(text, /Transfer to Ana|Left to pay/)
})

test("the reminder is short", () => {
  assert.equal(plain(billText({ ...base, kind: "reminder", language: "en" })), "Hi Dewi, a reminder that Rp 1.000.000 is still open for Tokyo March.\n\nTransfer to Ana\n\nThank you,\nJastip Ana")
})

test("the bill can be sent in Indonesian", () => {
  const text = plain(billText({ ...base, language: "id" }))
  assert.match(text, /^Halo Dewi, berikut tagihan/)
  assert.match(text, /\*Sisa: Rp 1\.000\.000\*/)
})

test("empty seller and payment details leave no gaps", () => {
  const text = billText({ ...base, seller: "", paymentInfo: "", language: "en" })
  assert.match(text, /Thank you$/)
  assert.doesNotMatch(text, /\n{3}/)
})

test("a product without a price is never called paid", () => {
  const products = [{ itemName: "Bag", sellingPrice: 100000 }, { itemName: "Tas", sellingPrice: 0 }]
  const some = plain(billText({ ...base, products, total: 100000, paid: 100000, due: 0, language: "en" }))
  assert.match(some, /2\. Tas: price to follow/)
  assert.doesNotMatch(some, /Paid in full|Rp 0/)
  const none = plain(billText({ ...base, products: products.slice(1), total: 0, paid: 0, due: 0, language: "id" }))
  assert.match(none, /1\. Tas: harga menyusul/)
  assert.doesNotMatch(none, /Lunas|Total|Rp 0/)
})
