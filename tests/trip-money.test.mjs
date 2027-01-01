import test from "node:test"
import assert from "node:assert/strict"
import { loadTs } from "./load-ts.mjs"

const m = await loadTs("lib/trip-money.ts")
const product = (customerName, sellingPrice, costInIDR, extra = {}) => ({ id: `${customerName}${sellingPrice}`, tripId: "t", customerName, itemName: "Bag", itemPrice: 1, exchangeRate: costInIDR, extraCost: 0, costInIDR, sellingPrice, isPaymentReceived: false, isBought: true, shop: "", notes: "", createdAt: new Date(0), ...extra })
const payment = (customerName, amount) => ({ id: `${customerName}${amount}`, tripId: "t", customerName, amount, date: "2027-01-01", note: "" })

test("amounts follow the currency: no decimals for yen and rupiah, decimals for yuan", () => {
  assert.equal(m.parseAmount("12.500", "JPY"), 12500)
  assert.equal(m.parseAmount("Rp 1.250.000", "IDR"), 1250000)
  assert.equal(m.parseAmount("12.5", "CNY"), 12.5)
  assert.equal(m.parseAmount("12,50", "CNY"), 12.5)
  assert.equal(m.parseAmount("1.250,50", "CNY"), 1250.5)
  assert.equal(m.parseAmount("1,250", "USD"), 1250)
  assert.equal(m.parseAmount("", "JPY"), 0)
  assert.equal(m.parseAmount("-5", "CNY"), 0)
})

test("a typed rate is read the way that fits the currency", () => {
  assert.equal(m.parseRate("108,5", "JPY"), 108.5)
  assert.equal(m.parseRate("108.123", "JPY"), 108.123)
  assert.equal(m.parseRate("2.245", "CNY"), 2245)
  assert.equal(m.parseRate("11.532", "KRW"), 11.532)
  assert.equal(m.parseRate("16.450,75", "USD"), 16450.75)
  assert.equal(m.parseRate("0.635", "VND"), 0.635)
  assert.equal(m.parseRate("", "JPY"), 0)
})

test("any saved number survives opening and saving the form", () => {
  for (const [value, code] of [[108.123, "JPY"], [2245, "CNY"], [12.37, "KRW"]]) assert.equal(m.parseRate(m.rateText(value), code), value)
  for (const [value, code] of [[12500, "JPY"], [12.5, "CNY"], [1250.55, "USD"], [90000, "IDR"]]) assert.equal(m.parseAmount(m.amountText(value, code), code), value)
})

test("a rate far from normal is flagged", () => {
  assert.equal(m.isUnusualRate(108, "JPY"), false)
  assert.equal(m.isUnusualRate(2300, "JPY"), true)
  assert.equal(m.isUnusualRate(1.08, "JPY"), true)
})

test("cost includes the extra cost", () => {
  assert.equal(m.productCost(1000, 110, 15000), 125000)
})

test("the suggested price gives the wanted margin and rounds up to a thousand", () => {
  assert.equal(m.suggestPrice(100000, 20), 125000)
  assert.equal(m.suggestPrice(100100, 20), 126000)
  assert.equal(m.suggestPrice(0, 20), 0)
  assert.equal(m.suggestPrice(100000, 100), 0)
})

test("customers are grouped without case or outer spaces", () => {
  const list = m.customerBalances([product("Dewi", 100, 50), product(" dewi ", 200, 100)], [payment("DEWI", 50)])
  assert.equal(list.length, 1)
  assert.deepEqual([list[0].name, list[0].total, list[0].paid, list[0].due], ["Dewi", 300, 50, 250])
})

test("products marked paid before and new payments count once each", () => {
  const [ana] = m.customerBalances([product("Ana", 200, 100, { isPaymentReceived: true }), product("Ana", 200, 100)], [payment("Ana", 50)])
  assert.deepEqual([ana.total, ana.paid, ana.due, ana.credit], [400, 250, 150, 0])
})

test("paying too much shows as credit, never as negative debt", () => {
  const [ana] = m.customerBalances([product("Ana", 100, 50)], [payment("Ana", 130)])
  assert.deepEqual([ana.due, ana.credit], [0, 30])
})

test("a payment from a customer without products is still visible", () => {
  const [ana] = m.customerBalances([], [payment("Ana", 130)])
  assert.deepEqual([ana.name, ana.total, ana.credit], ["Ana", 0, 130])
})

test("the trip summary adds up", () => {
  const s = m.tripSummary({
    products: [product("Ana", 300, 200), product("Budi", 200, 150, { isPaymentReceived: true, isBought: false })],
    payments: [payment("Ana", 100)],
    expenses: [{ totalInIDR: 30 }],
  })
  assert.deepEqual(s, { products: 2, toBuy: 1, unpriced: 0, sales: 500, cost: 350, grossProfit: 150, margin: 30, expenses: 30, netProfit: 120, received: 300, unpaid: 200 })
})

test("an empty trip has zero margin, not NaN", () => {
  assert.equal(m.tripSummary({ products: [], payments: [], expenses: [] }).margin, 0)
})

test("the dashboard trip is the current one, else the latest", () => {
  const trip = (id, startDate, isActive = false) => ({ id, startDate, isActive })
  assert.equal(m.currentTrip([trip("a", "2026-01-01"), trip("b", "2026-05-01")]).id, "b")
  assert.equal(m.currentTrip([trip("a", "2026-01-01", true), trip("b", "2026-05-01")]).id, "a")
  assert.equal(m.currentTrip([]), undefined)
})

test("phone numbers become WhatsApp numbers", () => {
  assert.equal(m.whatsappNumber("0812-3456 789"), "628123456789")
  assert.equal(m.whatsappNumber("+62 812 3456 789"), "628123456789")
  assert.equal(m.whatsappNumber("812 3456 789"), "628123456789")
  assert.equal(m.whatsappNumber("+81 90 1234 5678"), "819012345678")
  assert.equal(m.whatsappNumber("abc"), "")
})

test("the WhatsApp link works with and without a number", () => {
  assert.equal(m.whatsappLink("0812 3456 789", "Hi & bye"), "https://wa.me/628123456789?text=Hi%20%26%20bye")
  assert.equal(m.whatsappLink("", "Hi"), "https://wa.me/?text=Hi")
})

test("unpaid bills join one customer across trips, largest first", () => {
  const trips = [{ id: "t", name: "T", startDate: "2026-01-01" }, { id: "u", name: "U", startDate: "2026-05-01" }]
  const list = m.unpaidBills(trips, [product("Ana", 100, 0), product("ana", 50, 0, { tripId: "u" }), product("Budi", 500, 0), product("Citra", 70, 0)], [payment("Citra", 70)])
  assert.deepEqual(list.map((p) => [p.name, p.due, p.bills.map((b) => b.trip.id)]), [["Budi", 500, ["t"]], ["Ana", 150, ["t", "u"]]])
})

test("decimals are not read as thousands", () => {
  assert.equal(m.parseAmount("12.5", "JPY"), 13)
  assert.equal(m.parseAmount("1.250,50", "JPY"), 1251)
  assert.equal(m.parseAmount("0.500", "USD"), 0.5)
  assert.equal(m.parseAmount("1.250.000", "JPY"), 1250000)
})

test("payback says how much of the trip the jastip profit covers", () => {
  const trip = { grossProfit: 5000000, expenses: 8000000, margin: 25, cost: 15000000, received: 12000000 }
  assert.deepEqual(m.tripPayback(trip), { percent: 62, left: 3000000, extra: 0, salesNeeded: 12000000, capital: 23000000, capitalLeft: 11000000 })
  const good = m.tripPayback({ ...trip, grossProfit: 9000000, received: 30000000 })
  assert.deepEqual([good.percent, good.left, good.extra, good.salesNeeded, good.capitalLeft], [112, 0, 1000000, 0, 0])
})

test("payback never claims 100 percent early and copes with no profit or no expenses", () => {
  const trip = { grossProfit: 999999, expenses: 1000000, margin: 30, cost: 0, received: 0 }
  assert.equal(m.tripPayback(trip).percent, 99)
  const loss = m.tripPayback({ ...trip, grossProfit: -500, margin: -5 })
  assert.deepEqual([loss.percent, loss.left, loss.salesNeeded], [0, 1000500, 0])
  assert.equal(m.tripPayback({ ...trip, expenses: 0 }), null)
})

test("expenses add up per category, largest first", () => {
  assert.deepEqual(m.expensesByCategory([{ category: "Hotel", totalInIDR: 200 }, { category: "Pesawat", totalInIDR: 500 }, { category: "Hotel", totalInIDR: 100 }]), [["Pesawat", 500], ["Hotel", 300]])
})
