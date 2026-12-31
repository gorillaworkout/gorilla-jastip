import test from "node:test"
import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import ts from "typescript"
import { read, untranslated } from "./english-scan.mjs"

const PUBLIC = /^(app\/(page|layout|head|not-found)\.tsx|app\/sitemap\.ts|app\/(faq|panduan-tax-free|privacy|products|terms)\/|app\/jastipers\/(?!manage)|components\/[^/]+\.tsx|components\/layout\/public|lib\/osaka-trip\.ts)/
const files = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard", "app", "components", "contexts", "lib", "middleware.ts"], { encoding: "utf8" })
  .split("\n")
  .filter((path) => /\.tsx?$/.test(path) && !path.startsWith("components/ui/") && !path.includes("uangkuh"))

const scan = async (paths) => (await Promise.all(paths.map(untranslated))).flat()

test("admin and login screens are written in English", async () => {
  assert.deepEqual(await scan(files.filter((path) => !PUBLIC.test(path))), [])
})

test("public pages and their WhatsApp messages are written in English", async () => {
  assert.deepEqual(await scan(files.filter((path) => PUBLIC.test(path))), [])
})

test("no page formats dates in Indonesian", async () => {
  const found = []
  for (const path of files) {
    if (/toLocaleDateString\(["']id-ID|DateTimeFormat\(["']id-ID|toLocaleString\(["']id-ID["'], \{ month|import \{ id \} from "date-fns/.test(await read(path))) found.push(path)
  }
  assert.deepEqual(found, [])
})

test("the document, app manifest and offline page declare English", async () => {
  assert.match(await read("app/layout.tsx"), /<html lang="en"/)
  assert.match(await read("public/offline.html"), /<html lang="en"/)
  assert.doesNotMatch(await read("public/offline.html"), /Kamu sedang|Coba lagi/)
  assert.doesNotMatch(await read("public/site.webmanifest"), /Jasa titip/i)
})

test("trip expense categories keep their stored value and get an English label", async () => {
  const { outputText } = ts.transpileModule(await read("lib/expense-category.ts"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } })
  const { EXPENSE_CATEGORIES, expenseCategoryLabel } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`)
  assert.deepEqual(EXPENSE_CATEGORIES, ["Transport", "Makan", "Jajan", "Belanja", "Wisata", "Lainnya"])
  assert.deepEqual(EXPENSE_CATEGORIES.map(expenseCategoryLabel), ["Transport", "Food", "Snacks", "Shopping", "Sightseeing", "Other"])
  assert.equal(expenseCategoryLabel("other"), "other")
})

test("monthly expense categories keep their ids and show English names", async () => {
  const service = await read("lib/monthly-expenses-service.ts")
  const names = Object.fromEntries([...service.matchAll(/id: ['"](\w+)['"], name: ['"]([^'"]+)['"]/g)].map(([, id, name]) => [id, name]))
  assert.deepEqual(names, { ...names, jajan: "Snacks", makan: "Food", utang: "Debt", other: "Other" })
  assert.ok(Object.values(names).includes("Rent"))
})

test("installed apps replace the cached Indonesian offline page", async () => {
  assert.doesNotMatch(await read("public/sw.js"), /VERSION = "v1"/)
})

test("counts use the singular for one", async () => {
  const { outputText } = ts.transpileModule(await read("lib/plural.ts"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } })
  const { plural } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`)
  assert.deepEqual([plural(1, "item"), plural(0, "item"), plural(2, "entry", "entries"), plural(1, "entry", "entries")], ["1 item", "0 items", "2 entries", "1 entry"])
  const hardcoded = []
  for (const path of files) {
    if (/\} (products|profiles|items|entries|orders|jastipers|verified jastipers|trips completed|transactions|days)\b/.test(await read(path))) hardcoded.push(path)
  }
  assert.deepEqual(hardcoded, [])
})
