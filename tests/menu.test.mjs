import test from "node:test"
import assert from "node:assert/strict"
import ts from "typescript"
import { access } from "node:fs/promises"
import { read } from "./english-scan.mjs"
import nextConfig from "../next.config.mjs"

test("monthly expenses is gone and its old address opens Uangkuh", async () => {
  assert.doesNotMatch(await read("lib/navigation.ts"), /monthly-expenses/)
  await assert.rejects(access(new URL("../app/monthly-expenses/page.tsx", import.meta.url)))
  const redirects = await nextConfig.redirects()
  assert.deepEqual(redirects.find((r) => r.source === "/monthly-expenses"), { source: "/monthly-expenses", destination: "/uangkuh", permanent: false })
})

const load = async () => {
  const { outputText } = ts.transpileModule(await read("lib/navigation.ts"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } })
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`)
}

test("menus follow the role", async () => {
  const { navigationFor } = await load()
  const names = (role, china) => navigationFor(role, china).map((item) => item.name)
  assert.deepEqual(names("user", false), ["Dashboard", "Jastip", "Uangkuh", "Settings"])
  assert.deepEqual(names("user", true), ["Dashboard", "Jastip", "Uangkuh", "China jastip", "Settings"])
  assert.deepEqual(names("admin", true), ["Dashboard", "Jastip", "Uangkuh", "My site", "China jastip", "Users", "Settings"])
})

test("periods come first and my site holds the public pages", async () => {
  const menu = (await load()).navigationFor("admin", true)
  assert.deepEqual(menu.find((item) => item.name === "Jastip").children.map((child) => child.name), ["Periods", "Expenses", "Income", "Analytics"])
  assert.deepEqual(menu.find((item) => item.name === "My site").children.map((child) => child.href), ["/departures", "/jastipers/manage"])
})

test("member pages need a login, not the owner role", async () => {
  for (const page of ["dashboard", "periods", "pendapatan", "pengeluaran", "analytics", "uangkuh", "settings"]) {
    const source = await read(`app/${page}/page.tsx`)
    assert.match(source, /<AuthGuard>/, page)
    assert.doesNotMatch(source, /AdminGuard/, page)
  }
  for (const page of ["departures", "jastipers/manage"]) assert.match(await read(`app/${page}/page.tsx`), /<AdminGuard>/, page)
})

test("owner features stay hidden from other users", async () => {
  const uangkuh = await read("app/uangkuh/page.tsx")
  assert.match(uangkuh, /isOwner && <DropdownMenuItem[^\n]*Import statement photo or PDF/)
  const dashboard = await read("app/dashboard/page.tsx")
  assert.match(dashboard, /\{chinaAccess && \(/)
  assert.match(dashboard, /isOwner \? JastiperService\.getAllJastipers\(\)/)
  assert.match(dashboard, /Start with your first trip\./)
})

test("the expense filter by person only shows when several people recorded expenses", async () => {
  const source = await read("app/pengeluaran/page.tsx")
  assert.match(source, /recorders\.length > 1 && \(/)
  assert.doesNotMatch(source, /Admin:|All admins|>Admin</)
})
