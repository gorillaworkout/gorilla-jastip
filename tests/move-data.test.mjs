import test from "node:test"
import assert from "node:assert/strict"
import ts from "typescript"
import { read } from "./english-scan.mjs"

// Firestore tiruan di memori: cukup untuk menjalankan penyalinan sungguhan
const setup = async (store, { failOn } = {}) => {
  globalThis.fake = {
    db: {},
    collection: (_db, name) => name,
    workspaceCollection: (name) => `ws/${name}`,
    workspaceDoc: (name, id) => ({ name: `ws/${name}`, id }),
    getDocsFromServer: async (name) => ({ docs: Object.entries(store[name] ?? {}).map(([id, data]) => ({ id, data: () => data })) }),
    writeBatch: () => {
      const writes = []
      return {
        set: (ref, data) => writes.push([ref, data]),
        commit: async () => {
          assert.ok(writes.length <= 400)
          if (writes.some(([ref]) => ref.name === failOn)) throw new Error("offline")
          for (const [ref, data] of writes) (store[ref.name] ??= {})[ref.id] = { ...data }
        },
      }
    },
  }
  const source = (await read("lib/move-data.ts")).replace(/^import [^\n]*\n/gm, "")
  const { outputText } = ts.transpileModule(`const { db, collection, workspaceCollection, workspaceDoc, getDocsFromServer, writeBatch } = globalThis.fake\n${source}\n// ${Math.random()}`, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } })
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`)
}
const oldData = () => ({
  periods: { p1: { name: "Sept" }, p2: { name: "Jan" } },
  periodItems: Object.fromEntries(Array.from({ length: 900 }, (_, i) => [`i${i}`, { periodId: "p1", sellingPrice: i }])),
  expenses: { e1: { totalInIDR: 5 } },
  incomes: {},
})

test("only missing documents are copied", async () => {
  const { missingIds } = await setup({})
  assert.deepEqual(missingIds(["a", "b", "c"], ["b"]), ["a", "c"])
  assert.deepEqual(missingIds(["a"], ["a"]), [])
})

test("everything is copied unchanged and the originals stay", async () => {
  const store = oldData()
  const { hasDataToMove, moveOldData } = await setup(store)
  assert.equal(await hasDataToMove(), true)
  const result = await moveOldData()
  assert.deepEqual(result.periodItems, { old: 900, copied: 900, skipped: 0 })
  for (const name of ["periods", "periodItems", "expenses"]) assert.deepEqual(store[`ws/${name}`], oldData()[name])
  assert.deepEqual(store.periods, oldData().periods)
  assert.equal(await hasDataToMove(), false)
})

test("a second copy keeps later edits, and deleting a trip does not bring the card back", async () => {
  const store = oldData()
  const { hasDataToMove, moveOldData } = await setup(store)
  await moveOldData()
  store["ws/periodItems"].i1.sellingPrice = 777
  assert.equal((await moveOldData()).periodItems.copied, 0)
  assert.equal(store["ws/periodItems"].i1.sellingPrice, 777)
  delete store["ws/periods"].p2
  assert.equal(await hasDataToMove(), false)
})

test("an interrupted copy can be finished later", async () => {
  const store = oldData()
  const broken = await setup(store, { failOn: "ws/expenses" })
  await assert.rejects(broken.moveOldData())
  assert.equal(await broken.hasDataToMove(), true)
  const { moveOldData } = await setup(store)
  const result = await moveOldData()
  assert.deepEqual(result.periodItems, { old: 900, copied: 0, skipped: 900 })
  assert.equal(result.periods.copied, 2)
})

test("moving never deletes anything", async () => {
  assert.doesNotMatch(await read("lib/move-data.ts"), /deleteDoc|\.delete\(/)
})
