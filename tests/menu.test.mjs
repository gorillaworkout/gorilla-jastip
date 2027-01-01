import test from "node:test"
import assert from "node:assert/strict"
import { access } from "node:fs/promises"
import { read } from "./english-scan.mjs"
import nextConfig from "../next.config.mjs"

test("monthly expenses is gone and its old address opens Uangkuh", async () => {
  assert.doesNotMatch(await read("components/layout/sidebar.tsx"), /monthly-expenses/)
  await assert.rejects(access(new URL("../app/monthly-expenses/page.tsx", import.meta.url)))
  const redirects = await nextConfig.redirects()
  assert.deepEqual(redirects.find((r) => r.source === "/monthly-expenses"), { source: "/monthly-expenses", destination: "/uangkuh", permanent: false })
})
