import test from "node:test"
import assert from "node:assert/strict"
import { read } from "./english-scan.mjs"

const files = ["lib/jastip-data.ts", "components/uangkuh/jastip-profit.tsx"]

test("jastip data is only reached through the workspace", async () => {
  for (const file of files) assert.doesNotMatch(await read(file), /collection\(\s*db!?, "(?!orderForms")/, file)
})

test("the workspace belongs to the logged in account", async () => {
  const source = await read("lib/workspace.ts")
  assert.match(source, /auth\?\.currentUser/)
  assert.match(source, /"workspaces", uid, name/)
})
