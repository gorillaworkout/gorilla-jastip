import test from "node:test"
import assert from "node:assert/strict"
import ts from "typescript"
import { read } from "./english-scan.mjs"

const load = async () => {
  const source = (await read("lib/osaka-trip.ts")).replace(/^import .* from "react"$/m, "")
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } })
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`)
}

test("a trip is over only after its return day ends in Jakarta", async () => {
  const { isTripOver } = await load()
  assert.equal(isTripOver("2026-12-13", new Date("2026-11-01T00:00:00+07:00")), false)
  assert.equal(isTripOver("2026-12-13", new Date("2026-12-13T23:59:59+07:00")), false)
  assert.equal(isTripOver("2026-12-13", new Date("2026-12-14T00:00:00+07:00")), true)
})

test("every place that shows the featured trip hides it when it is over", async () => {
  assert.match(await read("components/osaka-trip-banner.tsx"), /if \(!visible\) return null/)
  assert.match(await read("components/osaka-trip-card.tsx"), /if \(!visible\) return null/)
  assert.match(await read("app/departures/page.tsx"), /\{featuredTripVisible && \(/)
})
