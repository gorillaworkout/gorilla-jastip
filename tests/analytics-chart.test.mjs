import test from "node:test"
import assert from "node:assert/strict"
import ts from "typescript"
import { read } from "./english-scan.mjs"

const load = async () => {
  const { outputText } = ts.transpileModule(await read("lib/axis-amount.ts"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } })
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`)
}

test("chart axis amounts stay short and readable", async () => {
  const { axisAmount } = await load()
  const cases = [[0, "0"], [1, "1"], [500, "500"], [250_000, "250K"], [1_500_000, "1.5M"], [6_000_000, "6M"], [-4_000_000, "-4M"], [0.1 + 0.2, "0.3"]]
  for (const [value, label] of cases) assert.equal(axisAmount(value), label)
})

test("the trend chart says so when there are no sales to draw", async () => {
  const page = await read("app/analytics/page.tsx")
  assert.match(page, /tickFormatter=\{axisAmount\}/)
  assert.match(page, /monthlyData\.some\(\(month\) => month\.products > 0\)/)
  assert.match(page, /No sales in the last six months for this selection\./)
})
