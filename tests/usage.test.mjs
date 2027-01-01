import test from "node:test"
import assert from "node:assert/strict"
import ts from "typescript"
import { read } from "./english-scan.mjs"

const load = async (fake = {}) => {
  globalThis.usageFake = fake
  const source = (await read("lib/usage.ts")).replace(/^import [^\n]*\n/gm, "")
  const { outputText } = ts.transpileModule(`const { db, doc, updateDoc, serverTimestamp, getCountFromServer, getDocsFromServer, collection, workspaceCollection } = globalThis.usageFake\n${source}\n// ${Math.random()}`, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } })
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`)
}
const now = new Date("2027-01-01T12:00:00Z")
const ago = (minutes) => new Date(now.getTime() - minutes * 60_000)

test("usage is written at most once an hour", async () => {
  const { isUsageDue } = await load()
  assert.equal(isUsageDue(null, now), true)
  assert.equal(isUsageDue(ago(59), now), false)
  assert.equal(isUsageDue(ago(61), now), true)
})

test("the summary counts active users and users with trips", async () => {
  const { summarizeUsers } = await load()
  const user = (lastActiveAt, tripCount) => ({ lastActiveAt, tripCount })
  assert.deepEqual(summarizeUsers([user(now, 2), user(ago(31 * 24 * 60), 0), user(null, 0)], now), { total: 3, activeLast30Days: 1, withTrips: 1 })
})

test("only counts are written to the user's own profile", async () => {
  let written
  const { recordUsage } = await load({
    db: {}, doc: (_db, ...path) => path.join("/"), serverTimestamp: () => "now", workspaceCollection: (name) => name,
    getCountFromServer: async (name) => ({ data: () => ({ count: name === "periods" ? 2 : 9 }) }),
    updateDoc: async (ref, data) => { written = [ref, data] },
  })
  await recordUsage("ana")
  assert.deepEqual(written, ["users/ana", { lastActiveAt: "now", tripCount: 2, productCount: 9 }])
})

test("users are listed newest activity first, and old profiles without counts still show", async () => {
  const stamp = (date) => ({ toDate: () => date })
  const rows = { old: { email: "old@x.id", role: "user", name: { a: 1 } }, ana: { name: "Ana", email: "ana@x.id", role: "user", createdAt: stamp(ago(99)), lastActiveAt: stamp(ago(5)), tripCount: 1, productCount: 4 }, boss: { name: "Boss", email: "boss@x.id", role: "admin", lastActiveAt: stamp(now) } }
  const { listUsers } = await load({ db: {}, collection: () => "users", getDocsFromServer: async () => ({ docs: Object.entries(rows).map(([id, data]) => ({ id, data: () => data })) }) })
  const users = await listUsers()
  assert.deepEqual(users.map((user) => user.id), ["boss", "ana", "old"])
  assert.deepEqual(users[2], { id: "old", name: "", email: "old@x.id", role: "user", joinedAt: null, lastActiveAt: null, tripCount: 0, productCount: 0 })
})

test("the users page is for the owner and shows no customer data", async () => {
  const page = await read("app/users/page.tsx")
  assert.match(page, /<AdminGuard>/)
  assert.doesNotMatch(page, /periods-service|expenses-service|incomes-service|workspaceCollection/)
})

test("recording usage never blocks login", async () => {
  assert.match(await read("lib/usage.ts"), /void recordUsage\([^)]*\)\.catch\(/)
})

test("counts follow every added or deleted period and product", async () => {
  const source = await read("lib/periods-service.ts")
  for (const name of ["createPeriod", "deletePeriod", "addItem", "deleteItem", "addCustomerWithItems"]) {
    const start = source.indexOf(`static async ${name}(`)
    assert.ok(start > 0, name)
    assert.match(source.slice(start, source.indexOf("\n  static ", start + 1)), /trackUsage\(/, name)
  }
  assert.match(await read("app/dashboard/page.tsx"), /onDone=[\s\S]{0,160}trackUsage\(/)
})
