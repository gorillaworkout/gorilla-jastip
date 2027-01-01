import test from "node:test"
import assert from "node:assert/strict"
import { loadTs } from "./load-ts.mjs"

test("requests are read only after the new order link is saved on the server", async () => {
  const listeners = {}
  const stopped = []
  const { watchOrderForm } = await loadTs("lib/jastip-data.ts", {
    ...await loadTs("lib/trip-money.ts"), db: {},
    doc: (parent, id) => `${parent}/${id}`, collection: (_db, ...path) => path.join("/"),
    onSnapshot: (path, ...rest) => { listeners[path] = rest.find((arg) => typeof arg === "function"); return () => stopped.push(path) },
  })
  const forms = []
  const requests = []
  const stop = watchOrderForm("f", (form) => forms.push(form?.title ?? null), (list) => requests.push(list.length), assert.fail)
  const send = (pending) => listeners["orderForms/f"]({ exists: () => true, data: () => ({ title: "Tokyo", ownerId: "ana", isOpen: true }), metadata: { hasPendingWrites: pending } })

  send(true)
  assert.deepEqual(forms, ["Tokyo"])
  assert.equal(listeners["orderForms/f/requests"], undefined)
  send(false)
  listeners["orderForms/f/requests"]({ docs: [] })
  assert.deepEqual(requests, [0])
  stop()
  assert.deepEqual(stopped.sort(), ["orderForms/f", "orderForms/f/requests"])
})
