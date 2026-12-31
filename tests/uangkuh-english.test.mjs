import test from "node:test"
import assert from "node:assert/strict"
import { readdir } from "node:fs/promises"
import ts from "typescript"
import { read, untranslated } from "./english-scan.mjs"

const root = new URL("../", import.meta.url)

const loadShared = async () => {
  const { outputText } = ts.transpileModule(await read("components/uangkuh/shared.ts"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } })
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`)
}

test("every Uangkuh screen is written in English", async () => {
  const components = (await readdir(new URL("components/uangkuh/", root))).filter((name) => name.endsWith(".tsx"))
  const found = (await Promise.all(["app/uangkuh/page.tsx", ...components.map((name) => `components/uangkuh/${name}`)].map(untranslated))).flat()
  assert.deepEqual(found, [])
})

test("AI import messages shown to the user are in English", async () => {
  const instructionsForAi = /Ekstrak semua transaksi|Baca seluruh text|PDF ini scan/
  const found = (await untranslated("app/api/uangkuh/extract/route.ts")).filter((line) => !instructionsForAi.test(line))
  assert.deepEqual(found, [])
})

test("dates and months are shown in English", async () => {
  const { formatDate, formatMonth } = await loadShared()
  assert.equal(formatDate("2026-10-05"), "5 October")
  assert.equal(formatMonth("2026-12"), "December 2026")
})

test("built-in categories get an English label and custom ones keep their name", async () => {
  const { categoryLabel } = await loadShared()
  assert.equal(categoryLabel("Makan"), "Food")
  assert.equal(categoryLabel("Lainnya"), "Other")
  assert.equal(categoryLabel("Kas Latihan"), "Kas Latihan")
})

test("counts use the singular only for one", async () => {
  const { plural } = await loadShared()
  assert.equal(plural(1, "transaction"), "1 transaction")
  assert.equal(plural(3, "transaction"), "3 transactions")
  assert.equal(plural(0, "transaction"), "0 transactions")
})

test("the cash wallet gets an English label and other wallets keep their name", async () => {
  const { walletName } = await loadShared()
  assert.equal(walletName("Tunai"), "Cash")
  assert.equal(walletName("BCA"), "BCA")
})

test("typed categories match the stored name in either language", async () => {
  const { findCategory } = await loadShared()
  const known = ["Makan", "Tagihan", "Kas Latihan"]
  assert.equal(findCategory("food", known), "Makan")
  assert.equal(findCategory("MAKAN", known), "Makan")
  assert.equal(findCategory("kas latihan", known), "Kas Latihan")
  assert.equal(findCategory("Rent", known), undefined)
})

test("typed wallets match the stored name in either language", async () => {
  const { findWallet } = await loadShared()
  assert.equal(findWallet("cash"), "Tunai")
  assert.equal(findWallet("Tunai"), "Tunai")
  assert.equal(findWallet("OVO"), "OVO")
  assert.equal(findWallet(""), "")
})
