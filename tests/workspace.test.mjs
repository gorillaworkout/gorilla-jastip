import test from "node:test"
import assert from "node:assert/strict"
import { read } from "./english-scan.mjs"

const files = ["lib/periods-service.ts", "lib/expenses-service.ts", "lib/incomes-service.ts", "components/uangkuh/jastip-profit.tsx"]

test("jastip data is only reached through the workspace", async () => {
  for (const file of files) assert.doesNotMatch(await read(file), /collection\(\s*(db|store)|doc\(\s*db/, file)
})

test("the workspace belongs to the logged in account", async () => {
  const source = await read("lib/workspace.ts")
  assert.match(source, /auth\?\.currentUser/)
  assert.match(source, /"workspaces", uid, name/)
})

test("loading one period reads only that period's products", async () => {
  const source = await read("lib/periods-service.ts")
  const body = source.slice(source.indexOf("static async getPeriodItems"), source.indexOf("static async updatePeriodStatistics"))
  assert.match(body, /where\("periodId", "==", periodId\)/)
})
