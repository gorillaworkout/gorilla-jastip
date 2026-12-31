import test from "node:test"
import assert from "node:assert/strict"
import ts from "typescript"
import { read } from "./english-scan.mjs"

test("the layout and login provider send page text without waiting for the browser", async () => {
  assert.doesNotMatch(await read("app/layout.tsx"), /ClientOnly/)
  assert.doesNotMatch(await read("contexts/auth-context.tsx"), /if \(!mounted\)/)
})

test("the home page does not wait for the login check", async () => {
  const page = await read("app/page.tsx")
  assert.doesNotMatch(page, /useAuth/)
  assert.doesNotMatch(page, /if \(loading\)/)
})

test("the home page has no text that differs between build time and visit time", async () => {
  assert.doesNotMatch(await read("app/page.tsx"), /\{new Date\(\)/)
})

// Menjalankan efek PwaRegister dengan browser tiruan dan menghitung muat ulang halaman
const reloads = async (controller) => {
  const source = (await read("components/pwa-register.tsx")).replace(/^import .*$/m, "")
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } })
  let count = 0
  let change
  const serviceWorker = { controller, register: async () => {}, addEventListener: (_, listener) => { change = listener } }
  const window = { location: { reload: () => count++ } }
  const exports = {}
  new Function("exports", "useEffect", "window", "navigator", "process", outputText)(exports, (effect) => effect(), window, { serviceWorker }, { env: { NODE_ENV: "production" } })
  exports.PwaRegister()
  change()
  change()
  return count
}

test("a first visit is not reloaded, an update reloads once", async () => {
  assert.equal(await reloads(null), 0)
  assert.equal(await reloads({}), 1)
})

test("the jastiper list shows its heading while jastipers load", async () => {
  const page = await read("app/jastipers/page.tsx")
  const loadingView = page.slice(page.indexOf("if (loading) {"), page.indexOf("Showing {plural"))
  assert.equal(loadingView.match(/\{heading\}/g)?.length, 2)
})
