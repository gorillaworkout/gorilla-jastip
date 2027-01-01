import { after, before, test } from "node:test"
import { readFileSync } from "node:fs"
import { assertFails, assertSucceeds, initializeTestEnvironment } from "@firebase/rules-unit-testing"
import { collection, collectionGroup, deleteDoc, doc, getDoc, getDocs, serverTimestamp, setDoc, setLogLevel, updateDoc } from "firebase/firestore"

const OLD_NAMES = ["periods", "periodItems", "expenses", "incomes"]
const NAMES = [...OLD_NAMES, "payments", "customers", "itemPhotos", "settings"]
let env

const as = (uid) => env.authenticatedContext(uid, { email: `${uid}@x.id` }).firestore()
const anonymous = () => env.unauthenticatedContext().firestore()
const profile = (uid, role = "user") => ({ id: uid, email: `${uid}@x.id`, name: uid, role, createdAt: new Date() })

before(async () => {
  setLogLevel("silent")
  env = await initializeTestEnvironment({
    projectId: "demo-rules",
    firestore: { rules: readFileSync(new URL("../../firestore.rules", import.meta.url), "utf8") },
  })
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore()
    await setDoc(doc(db, "users/ana"), profile("ana"))
    await setDoc(doc(db, "users/budi"), profile("budi"))
    await setDoc(doc(db, "users/owner"), profile("owner", "admin"))
    for (const name of NAMES) {
      await setDoc(doc(db, `workspaces/ana/${name}/x`), { a: 0 })
    }
    for (const name of OLD_NAMES) await setDoc(doc(db, `${name}/old`), { a: 0 })
  })
})
after(() => env.cleanup())

for (const name of NAMES) {
  test(`${name}: only its owner can use it`, async () => {
    const path = `workspaces/ana/${name}/x`
    await assertSucceeds(getDoc(doc(as("ana"), path)))
    await assertSucceeds(getDocs(collection(as("ana"), `workspaces/ana/${name}`)))
    await assertSucceeds(setDoc(doc(as("ana"), path), { a: 1 }))
    for (const other of ["budi", "owner"]) {
      await assertFails(getDoc(doc(as(other), path)))
      await assertFails(getDocs(collection(as(other), `workspaces/ana/${name}`)))
      await assertFails(setDoc(doc(as(other), path), { a: 2 }))
      await assertFails(setDoc(doc(as(other), `workspaces/ana/${name}/new`), { a: 2 }))
      await assertFails(deleteDoc(doc(as(other), path)))
    }
    await assertFails(getDoc(doc(anonymous(), path)))
    await assertFails(getDocs(collectionGroup(as("budi"), name)))
  })
}

test("unknown workspace collections are refused", async () => {
  await assertFails(setDoc(doc(as("ana"), "workspaces/ana/other/x"), { a: 1 }))
})

test("only the owner lists users", async () => {
  await assertSucceeds(getDocs(collection(as("owner"), "users")))
  await assertFails(getDocs(collection(as("ana"), "users")))
  await assertFails(getDoc(doc(as("ana"), "users/budi")))
  await assertFails(getDocs(collection(anonymous(), "users")))
})

test("a user updates only their own usage", async () => {
  const usage = { lastActiveAt: serverTimestamp(), tripCount: 1, productCount: 2 }
  await assertSucceeds(updateDoc(doc(as("ana"), "users/ana"), usage))
  await assertFails(updateDoc(doc(as("budi"), "users/ana"), usage))
  await assertFails(updateDoc(doc(as("ana"), "users/ana"), { ...usage, role: "admin" }))
  await assertFails(updateDoc(doc(as("ana"), "users/ana"), { ...usage, email: "someone@else.id" }))
  await assertFails(updateDoc(doc(as("ana"), "users/ana"), { ...usage, tripCount: -1 }))
  await assertFails(updateDoc(doc(as("ana"), "users/ana"), { ...usage, productCount: "many" }))
})

test("a new profile must use its own email and the user role", async () => {
  const mine = doc(as("cici"), "users/cici")
  await assertFails(setDoc(mine, { ...profile("cici"), email: "ana@x.id" }))
  await assertFails(setDoc(mine, profile("cici", "admin")))
  await assertFails(setDoc(mine, { ...profile("cici"), name: { a: 1 } }))
  await assertFails(setDoc(mine, { ...profile("cici"), name: "x".repeat(201) }))
  await assertFails(setDoc(mine, { ...profile("cici"), id: "ana" }))
  await assertFails(setDoc(mine, { ...profile("cici"), createdAt: "today" }))
  await assertSucceeds(setDoc(mine, profile("cici")))
})

test("old shared data stays closed to users", async () => {
  for (const name of NAMES) {
    await assertFails(getDocs(collection(as("ana"), name)))
    await assertFails(getDoc(doc(as("ana"), `${name}/old`)))
  }
})

test("China data needs a verified team email", async () => {
  await env.withSecurityRulesDisabled((context) => setDoc(doc(context.firestore(), "cina-team/member@x.id"), { email: "member@x.id" }))
  const member = (verified) => env.authenticatedContext("member", { email: "member@x.id", email_verified: verified }).firestore()
  await assertFails(getDocs(collection(member(false), "cina-orders")))
  await assertSucceeds(getDocs(collection(member(true), "cina-orders")))
  await assertSucceeds(getDoc(doc(member(true), "cina-team/member@x.id")))
  await assertFails(getDocs(collection(as("ana"), "cina-orders")))
})

test("old shared data is a read-only backup, also for the owner", async () => {
  await env.withSecurityRulesDisabled((context) => setDoc(doc(context.firestore(), "monthly-expenses/old"), { a: 0 }))
  for (const name of [...OLD_NAMES, "monthly-expenses"]) {
    const old = doc(as("owner"), `${name}/old`)
    await assertSucceeds(getDoc(old))
    await assertFails(updateDoc(old, { a: 1 }))
    await assertFails(deleteDoc(old))
    await assertFails(setDoc(doc(as("owner"), `${name}/new`), { a: 1 }))
  }
})

test("a user can delete their own profile, the site owner cannot", async () => {
  await env.withSecurityRulesDisabled((context) => setDoc(doc(context.firestore(), "users/citra"), profile("citra")))
  await assertFails(deleteDoc(doc(as("budi"), "users/citra")))
  await assertSucceeds(deleteDoc(doc(as("citra"), "users/citra")))
  await assertFails(deleteDoc(doc(as("owner"), "users/owner")))
})

test("deleting your profile twice is allowed, so an interrupted account deletion can finish", async () => {
  await assertSucceeds(deleteDoc(doc(as("ana"), "users/ana")))
  await assertSucceeds(deleteDoc(doc(as("ana"), "users/ana")))
  await assertFails(deleteDoc(doc(as("budi"), "users/ana")))
  await assertFails(deleteDoc(doc(as("owner"), "users/owner")))
})
