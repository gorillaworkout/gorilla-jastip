import test from "node:test"
import assert from "node:assert/strict"
import { loadTs } from "./load-ts.mjs"

const guess = (note) => (/kopi/.test(note) ? "Makan" : "Lainnya")
const { parseQuickEntry } = await loadTs("components/uangkuh/quick-entry.ts")
const parse = (text) => parseQuickEntry(text, "2027-01-01", guess)

test("one line becomes a filled transaction", () => {
  assert.deepEqual(parse("kopi susu 25rb bca"), { kind: "expense", amount: 25000, category: "Makan", date: "2027-01-01", note: "kopi susu", wallet: "BCA", walletTo: "" })
})

test("amounts can be written the way people type them", () => {
  const cases = { "25rb": 25000, "25 ribu": 25000, "25k": 25000, "2,5rb": 2500, "1.5jt": 1500000, "1,5 juta": 1500000, "25.000": 25000, "Rp25.000": 25000, "rp 1.250.000": 1250000, "1500": 1500, "25.000,00": 25000, "2jt": 2000000 }
  for (const [text, amount] of Object.entries(cases)) assert.equal(parse(`kopi ${text}`)?.amount, amount, text)
})

test("income and yesterday are understood", () => {
  const salary = parse("gaji 5jt jenius")
  assert.deepEqual([salary.kind, salary.category, salary.wallet], ["income", "Pendapatan", "Jenius"])
  assert.deepEqual([parse("+200rb jual sepatu").kind, parse("+200rb jual sepatu").note], ["income", "jual sepatu"])
  assert.deepEqual([parse("kopi 20rb kemarin").date, parse("coffee 20k yesterday cash").wallet], ["2026-12-31", "Tunai"])
})

test("a number that belongs to the name is not the amount", () => {
  assert.deepEqual([parse("7up 12rb").amount, parse("7up 12rb").note], [12000, "7up"])
  assert.deepEqual([parse("2 kopi 30rb").amount, parse("2 kopi 30rb").note], [30000, "2 kopi"])
  assert.deepEqual([parse("galaxy s24 15jt").amount, parse("iphone 15 12jt").amount], [15000000, 12000000])
  assert.equal(parse("2 kopi 30000").amount, 30000)
})

test("a line without a usable amount gives nothing", () => {
  for (const text of ["", "1m", "kopi", "kopi 0", "kopi 99999999999999jt"]) assert.equal(parse(text), null, text)
})

test("phone numbers and punctuation do not confuse the amount", () => {
  assert.equal(parse("transfer 20.000 081234567890").amount, 20000)
  assert.equal(parse("bensin 1.500rb").amount, 1500000)
  assert.equal(parse("makan 25k.").amount, 25000)
  assert.equal(parse("makan 25k, bca").wallet, "BCA")
})
