import { after, beforeEach, before, test } from "node:test"
import { readFileSync } from "node:fs"
import { assertFails, assertSucceeds, initializeTestEnvironment } from "@firebase/rules-unit-testing"
import { collection, deleteDoc, doc, getDoc, getDocs, increment, serverTimestamp, setDoc, setLogLevel, updateDoc, writeBatch } from "firebase/firestore"

let env
const as = (uid) => env.authenticatedContext(uid, { email: `${uid}@x.id` }).firestore()
const visitor = () => env.unauthenticatedContext().firestore()
const form = (extra = {}) => ({ ownerId: "ana", title: "Tokyo", note: "", sellerName: "Ana", isOpen: true, requestCount: 0, lastRequestId: "", createdAt: new Date(), ...extra })
const request = (extra = {}) => ({ customerName: "Dewi", phone: "0812", itemName: "Bag", quantity: 1, link: "", note: "", createdAt: serverTimestamp(), ...extra })

const send = (db, { id = "r1", data = request(), formId = "f", count = 1, last = id } = {}) => {
  const batch = writeBatch(db)
  batch.set(doc(db, `orderForms/${formId}/requests/${id}`), data)
  batch.update(doc(db, `orderForms/${formId}`), { requestCount: increment(count), lastRequestId: last })
  return batch.commit()
}
const seed = (extra) => env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), "orderForms/f"), form(extra)))

before(async () => {
  setLogLevel("silent")
  env = await initializeTestEnvironment({ projectId: "demo-orders", firestore: { rules: readFileSync(new URL("../../firestore.rules", import.meta.url), "utf8") } })
})
beforeEach(async () => { await env.clearFirestore(); await seed() })
after(() => env.cleanup())

test("anyone with the link can open the form, nobody can list forms of others", async () => {
  await assertSucceeds(getDoc(doc(visitor(), "orderForms/f")))
  await assertFails(getDocs(collection(visitor(), "orderForms")))
  await assertFails(getDocs(collection(as("budi"), "orderForms")))
})

test("a visitor can send a request but cannot read any", async () => {
  await assertSucceeds(send(visitor()))
  await assertFails(getDocs(collection(visitor(), "orderForms/f/requests")))
  await assertFails(getDoc(doc(visitor(), "orderForms/f/requests/r1")))
  await assertFails(getDocs(collection(as("budi"), "orderForms/f/requests")))
  await assertSucceeds(getDocs(collection(as("ana"), "orderForms/f/requests")))
})

test("a closed or full form takes no requests", async () => {
  await seed({ isOpen: false })
  await assertFails(send(visitor()))
  await seed({ requestCount: 200 })
  await assertFails(send(visitor()))
  await seed({ requestCount: 199 })
  await assertSucceeds(send(visitor()))
})

test("requests cannot skip or cheat the counter", async () => {
  const db = visitor()
  await assertFails(setDoc(doc(db, "orderForms/f/requests/r1"), request()))
  await assertFails(updateDoc(doc(db, "orderForms/f"), { requestCount: increment(1), lastRequestId: "none" }))
  await assertFails(send(db, { count: 0 }))
  await assertFails(send(db, { count: -1 }))
  const two = writeBatch(db)
  two.set(doc(db, "orderForms/f/requests/a"), request())
  two.set(doc(db, "orderForms/f/requests/b"), request())
  two.update(doc(db, "orderForms/f"), { requestCount: increment(1), lastRequestId: "b" })
  await assertFails(two.commit())
  await assertSucceeds(send(db))
  await assertFails(send(db, { data: request({ itemName: "Changed" }) }))
  await assertFails(updateDoc(doc(db, "orderForms/f"), { requestCount: increment(1), lastRequestId: "r1" }))
})

test("requests must have the right shape", async () => {
  for (const bad of [{ customerName: "" }, { customerName: "x".repeat(101) }, { itemName: 5 }, { quantity: 0 }, { quantity: 1000 }, { link: "javascript:alert(1)" }, { note: "x".repeat(501) }, { extra: 1 }, { createdAt: new Date(0) }]) {
    await assertFails(send(visitor(), { data: request(bad) }))
  }
  await assertSucceeds(send(visitor(), { data: request({ link: "https://shop.jp/a", note: "Blue" }) }))
})

test("only the seller changes or removes the form and its requests", async () => {
  await send(visitor())
  await assertFails(updateDoc(doc(visitor(), "orderForms/f"), { isOpen: false }))
  await assertFails(updateDoc(doc(as("budi"), "orderForms/f"), { title: "x" }))
  await assertFails(deleteDoc(doc(as("budi"), "orderForms/f")))
  await assertFails(deleteDoc(doc(visitor(), "orderForms/f/requests/r1")))
  const db = as("ana")
  await assertFails(updateDoc(doc(db, "orderForms/f"), { ownerId: "budi" }))
  await assertSucceeds(updateDoc(doc(db, "orderForms/f"), { isOpen: false, note: "Closed" }))
  const batch = writeBatch(db)
  batch.delete(doc(db, "orderForms/f/requests/r1"))
  batch.update(doc(db, "orderForms/f"), { requestCount: increment(-1) })
  await assertSucceeds(batch.commit())
  await assertSucceeds(deleteDoc(doc(db, "orderForms/f")))
})

test("a form can only be made for yourself and starts empty", async () => {
  await assertFails(setDoc(doc(visitor(), "orderForms/n"), form()))
  await assertFails(setDoc(doc(as("budi"), "orderForms/n"), form()))
  await assertFails(setDoc(doc(as("ana"), "orderForms/n"), form({ requestCount: 5 })))
  await assertFails(setDoc(doc(as("ana"), "orderForms/n"), form({ note: "x".repeat(501) })))
  await assertSucceeds(setDoc(doc(as("ana"), "orderForms/n"), form()))
})
