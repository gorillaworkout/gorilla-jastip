import test from "node:test"
import assert from "node:assert/strict"
import { loadTs } from "./load-ts.mjs"

const money = await loadTs("lib/trip-money.ts")
const stamp = (iso) => ({ toDate: () => new Date(iso) })

// Firestore tiruan: data di memori, mencatat setiap penulisan
const setup = async (data = {}) => {
  const store = structuredClone(data)
  let next = 0
  const ref = (name, id) => ({ name, id, path: `${name}/${id}` })
  const apply = { set: (r, v, o) => { (store[r.name] ??= {})[r.id] = o?.merge ? { ...store[r.name][r.id], ...v } : v }, update: (r, v) => { if (!store[r.name]?.[r.id]) throw new Error(`missing ${r.path}`); Object.assign(store[r.name][r.id], v) }, delete: (r) => { delete store[r.name]?.[r.id] } }
  const calls = { commits: 0, usage: 0 }
  const fakes = {
    ...money, db: {}, auth: { currentUser: { uid: "ana" } },
    workspaceCollection: (name) => ({ name }), workspaceDoc: (name, id) => ref(name, id),
    collection: (_db, ...path) => ({ name: path.join("/") }),
    doc: (parent, ...path) => path.length ? ref([parent.name, ...path.slice(0, -1)].filter(Boolean).join("/"), path.at(-1)) : ref(parent.name, `new${++next}`),
    where: (field, _op, value) => ({ field, value }), query: (c, w) => ({ ...c, w }),
    getDocs: async (q) => ({ docs: Object.entries(store[q.name] ?? {}).filter(([, v]) => !q.w || v[q.w.field] === q.w.value).map(([id, v]) => ({ id, ref: ref(q.name, id), data: () => v })) }),
    writeBatch: () => { const jobs = []; const add = (kind) => (...a) => jobs.push(() => apply[kind](...a)); return { set: add("set"), update: add("update"), delete: add("delete"), commit: async () => { calls.commits++; jobs.forEach((job) => job()) } } },
    setDoc: async (...a) => apply.set(...a), updateDoc: async (...a) => apply.update(...a), deleteDoc: async (...a) => apply.delete(...a),
    getDocsFromServer: (q) => fakes.getDocs(q),
    getDoc: async (r) => ({ exists: () => Boolean(store[r.name]?.[r.id]) }),
    runTransaction: async (_db, run) => { const jobs = []; const add = (kind) => (...a) => jobs.push(() => apply[kind](...a)); const result = await run({ get: async (r) => ({ exists: () => Boolean(store[r.name]?.[r.id]), data: () => store[r.name]?.[r.id] }), set: add("set"), update: add("update"), delete: add("delete") }); jobs.forEach((job) => job()); return result },
    increment: (n) => ({ increment: n }), serverTimestamp: () => "now", trackUsage: () => { calls.usage++ },
  }
  return { store, calls, data: await loadTs("lib/jastip-data.ts", fakes) }
}

test("old periods read as trips in yen", async () => {
  const { data } = await setup()
  assert.deepEqual(data.toTrip("p", { name: "Sept", startDate: stamp("2025-09-11T00:00:00Z"), endDate: stamp("2025-09-17T00:00:00Z"), isActive: true, totalRevenue: 5 }), { id: "p", name: "Sept", startDate: "2025-09-11", endDate: "2025-09-17", isActive: true, currency: "JPY", usualRate: 0, orderFormId: "" })
  assert.equal(data.toTrip("p", { name: "x", currency: "ZZZ" }).currency, "JPY")
})

test("old products read as bought, and a missing cost is worked out", async () => {
  const { data } = await setup()
  const p = data.toProduct("i", { periodId: "p", customerName: "Dewi", itemPrice: 100, exchangeRate: 110, sellingPrice: 20000, isPaymentReceived: true })
  assert.deepEqual([p.tripId, p.itemName, p.costInIDR, p.isBought, p.isPaymentReceived, p.extraCost], ["p", "Item", 11000, true, true, 0])
})

test("a new trip becomes the only current trip", async () => {
  const { data, store, calls } = await setup({ periods: { a: { name: "A", isActive: true } } })
  await data.saveTrip(null, { name: " B ", startDate: "2027-01-01", endDate: "2027-01-05", currency: "KRW", usualRate: 12 }, [{ id: "a", isActive: true }]).saved
  assert.equal(store.periods.a.isActive, false)
  const trip = store.periods.new1
  assert.deepEqual([trip.name, trip.isActive, trip.currency, trip.usualRate, trip.startDate.toISOString()], ["B", true, "KRW", 12, "2027-01-01T00:00:00.000Z"])
  assert.equal(calls.usage, 1)
})

test("editing a trip keeps whether it is current", async () => {
  const { data, store } = await setup({ periods: { a: { name: "A", isActive: true } } })
  await data.saveTrip("a", { name: "A2", startDate: "2027-01-01", endDate: "2027-01-05", currency: "JPY", usualRate: 0 }, []).saved
  assert.deepEqual([store.periods.a.name, store.periods.a.isActive], ["A2", true])
})

const input = { customerName: " Dewi ", itemName: "Bag", itemPrice: 100, exchangeRate: 110, extraCost: 1000, sellingPrice: 20000, isBought: false, shop: "Loft", notes: "" }

test("a product saves its cost and profit the way older pages expect", async () => {
  const { data, store, calls } = await setup()
  const { id, saved } = data.saveProduct(null, "t", input); await saved
  const p = store.periodItems[id]
  assert.deepEqual([p.periodId, p.customerName, p.costInIDR, p.profit, p.margin, p.isPaymentReceived, p.isBought], ["t", "Dewi", 12000, 8000, 40, false, false])
  assert.equal(calls.usage, 1)
})

test("editing a product never changes its payment mark", async () => {
  const { data, store } = await setup({ periodItems: { x: { periodId: "t", isPaymentReceived: true, createdAt: "old" } } })
  await data.saveProduct("x", "t", input).saved
  assert.deepEqual([store.periodItems.x.isPaymentReceived, store.periodItems.x.createdAt], [true, "old"])
})

test("deleting a trip removes everything that belongs to it and nothing else", async () => {
  const row = { periodId: "t" }, other = { periodId: "u" }
  const { data, store } = await setup({
    periods: { t: {}, u: {} }, periodItems: { a: row, b: other }, expenses: { a: row, b: other }, incomes: { a: row }, payments: { a: row, b: other }, itemPhotos: { a: row, b: other },
    orderForms: { f: { ownerId: "ana" } }, "orderForms/f/requests": { r: {} },
  })
  await data.deleteTrip({ id: "t", orderFormId: "f" })
  for (const name of ["periodItems", "expenses", "payments", "itemPhotos"]) assert.deepEqual(Object.keys(store[name]), ["b"], name)
  assert.deepEqual([Object.keys(store.periods), store.incomes, store.orderForms, store["orderForms/f/requests"]], [["u"], {}, {}, {}])
})

test("large trips are deleted in several batches", async () => {
  const { data, store, calls } = await setup({ periods: { t: {} }, periodItems: Object.fromEntries(Array.from({ length: 950 }, (_, i) => [`i${i}`, { periodId: "t" }])) })
  await data.deleteTrip({ id: "t", orderFormId: "" })
  assert.deepEqual([store.periodItems, store.periods], [{}, {}])
  assert.equal(calls.commits, 3)
})

test("renaming a customer moves products, payments and phone in every trip", async () => {
  const { data, store } = await setup({ periodItems: { a: { customerName: "Dewi" }, b: { customerName: "Ana" } }, payments: { c: { customerName: " dewi" } }, customers: { "c-dewi": { name: "Dewi", phone: "08" } } })
  await data.saveCustomer("Dewi", { name: "Dewi S", phone: "0812" }, { products: [{ id: "a", customerName: "Dewi" }, { id: "b", customerName: "Ana" }], payments: [{ id: "c", customerName: " dewi" }] })
  assert.deepEqual([store.periodItems.a.customerName, store.periodItems.b.customerName, store.payments.c.customerName], ["Dewi S", "Ana", "Dewi S"])
  assert.deepEqual(store.customers, { "c-dewi%20s": { name: "Dewi S", phone: "0812" } })
})

const asked = { id: "r", customerName: "Dewi", phone: "0812 3456 7890", itemName: "Bag", quantity: 2, link: "https://a.jp", note: "Blue" }
const withRequest = (extra = {}) => ({ orderForms: { f: { requestCount: 1 } }, "orderForms/f/requests": { r: {} }, ...extra })
const tripF = { id: "t", orderFormId: "f", usualRate: 110 }

test("an accepted request becomes a product to buy and leaves the list", async () => {
  const { data, store } = await setup(withRequest())
  assert.equal(await data.acceptRequest(tripF, asked, { name: "Dewi", phone: "" }), true)
  const p = store.periodItems["request-r"]
  assert.deepEqual([p.customerName, p.itemName, p.isBought, p.sellingPrice, p.exchangeRate, p.notes], ["Dewi", "Bag × 2", false, 0, 110, "Blue\nhttps://a.jp"])
  assert.deepEqual([store["orderForms/f/requests"], store.orderForms.f.requestCount], [{}, 0])
  assert.deepEqual(store.customers["c-dewi"], { name: "Dewi", phone: "0812 3456 7890" })
})

test("a request handled on another device is not added or counted again", async () => {
  const { data, store } = await setup({ orderForms: { f: { requestCount: 1 } }, periodItems: { "request-r": { sellingPrice: 500000, isBought: true } } })
  assert.equal(await data.acceptRequest(tripF, asked, { name: "Dewi", phone: "" }), false)
  assert.equal(await data.removeRequest("f", "r"), false)
  assert.deepEqual([store.periodItems["request-r"].sellingPrice, store.orderForms.f.requestCount], [500000, 1])
})

test("a saved phone number stays, and a different one is kept in the note", async () => {
  const { data, store } = await setup(withRequest({ customers: { "c-dewi": { name: "Dewi", phone: "0899 1111 2222" } } }))
  await data.acceptRequest(tripF, asked, { name: "Dewi", phone: "0899 1111 2222" })
  assert.equal(store.customers["c-dewi"].phone, "0899 1111 2222")
  assert.match(store.periodItems["request-r"].notes, /WhatsApp: 0812 3456 7890/)
})

test("a request asks who it is only when the name is known with another number", async () => {
  const { data } = await setup()
  const match = (names, phone, r = asked) => data.isSameNameOnly(names, phone, r)
  assert.equal(match([], ""), false)
  assert.equal(match([" dewi "], "+62 812-3456-7890"), false)
  assert.equal(match(["Dewi"], "0899 1111 2222"), true)
  assert.equal(match(["Dewi"], ""), true)
})

test("all requests can be removed at once", async () => {
  const { data, store } = await setup({ orderForms: { f: { requestCount: 3 } }, "orderForms/f/requests": { a: {}, b: {}, c: {} } })
  await data.removeAllRequests("f")
  assert.deepEqual([store["orderForms/f/requests"], store.orderForms.f.requestCount], [{}, { increment: -3 }])
})

test("a new link replaces the old one, which stops working", async () => {
  const { data, store, calls } = await setup(withRequest({ periods: { t: { orderFormId: "f" } } }))
  await data.replaceOrderForm({ id: "t", orderFormId: "f" }, { title: "T", note: "", sellerName: "", isOpen: true })
  const id = store.periods.t.orderFormId
  assert.notEqual(id, "f")
  assert.equal(calls.commits, 1)
  assert.deepEqual([Object.keys(store.orderForms), store.orderForms[id].isOpen, store["orderForms/f/requests"]], [[id], true, {}])
})

test("a trip whose order link is already gone can still be deleted", async () => {
  const { data, store } = await setup({ periods: { t: { orderFormId: "f" } }, orderForms: {} })
  await data.deleteTrip({ id: "t", orderFormId: "f" })
  assert.deepEqual(store.periods, {})
})

test("deleting the link also clears it from the trip", async () => {
  const { data, store } = await setup(withRequest({ periods: { t: { orderFormId: "f" } } }))
  await data.deleteOrderForm("f", "t")
  assert.deepEqual([store.orderForms, store.periods.t.orderFormId], [{}, ""])
})

test("renaming a trip renames its order page", async () => {
  const { data, store } = await setup({ periods: { t: { orderFormId: "f" } }, orderForms: { f: { title: "Old" } } })
  await data.saveTrip("t", { name: "New", startDate: "2027-01-01", endDate: "2027-01-02", currency: "JPY", usualRate: 0 }, [{ id: "t", isActive: true, orderFormId: "f" }]).saved
  assert.equal(store.orderForms.f.title, "New")
})

test("joining two customers keeps the number that was saved", async () => {
  const { data, store } = await setup({ customers: { "c-dewi": { name: "Dewi", phone: "0812" } } })
  await data.saveCustomer("Dewi S", { name: "Dewi", phone: "" }, { products: [], payments: [], customers: [{ name: "Dewi", phone: "0812" }] })
  assert.equal(store.customers["c-dewi"].phone, "0812")
  await data.saveCustomer("Dewi", { name: "Dewi", phone: "" }, { products: [], payments: [], customers: [{ name: "Dewi", phone: "0812" }] })
  assert.equal(store.customers["c-dewi"].phone, "")
})
