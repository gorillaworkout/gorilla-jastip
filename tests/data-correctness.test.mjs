import test from "node:test"
import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"

const source = async (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8")

test("departure create and edit reject return dates before departure", async () => {
  const page = await source("app/departures/page.tsx")
  assert.equal((page.match(/The return date cannot be before the departure date/g) || []).length, 2)
})

test("Uangkuh drafts allow category edits and destructive actions require confirmation", async () => {
  const page = await source("app/uangkuh/page.tsx")
  assert.match(page, /updateDraft\(index, "category", value\)/)
  assert.match(page, /confirm\("Delete this draft\?"\)/)
  assert.match(page, /confirm\(`Delete the category/)
  assert.match(page, /confirm\("Delete this transaction\?"\)/)
})

test("deleting a trip record always asks first", async () => {
  const page = await source("app/trips/[id]/page.tsx")
  for (const call of ["deleteProduct(", "deleteExpense(", "deletePayment(", "removeRequest(", "await deleteTrip("]) {
    const at = page.indexOf(call, page.indexOf("function TripContent"))
    assert.ok(at > 0 && page.slice(at - 420, at).includes("confirm("), call)
  }
})
