import test from "node:test"
import assert from "node:assert/strict"
import { loadTs } from "./load-ts.mjs"

const { listIsReady } = await loadTs("lib/list-ready.ts")
const cachedEmpty = { fromCache: true, empty: true }

test("an empty saved list waits for the server only for a moment", () => {
  assert.equal(listIsReady("payments", cachedEmpty, { online: true, waited: false }), false)
  assert.equal(listIsReady("payments", cachedEmpty, { online: true, waited: true }), true)
  assert.equal(listIsReady("payments", cachedEmpty, { online: false, waited: false }), true)
})

test("trips never look empty while the server has not answered", () => {
  assert.equal(listIsReady("trips", cachedEmpty, { online: true, waited: true }), false)
  assert.equal(listIsReady("trips", { fromCache: true, empty: false }, { online: true, waited: false }), true)
  assert.equal(listIsReady("trips", { fromCache: false, empty: true }, { online: true, waited: false }), true)
})
