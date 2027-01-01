import test from "node:test"
import assert from "node:assert/strict"
import { read } from "./english-scan.mjs"

const context = await read("contexts/auth-context.tsx")
const listener = context.slice(context.indexOf("onAuthStateChanged(auth"), context.indexOf("const loginWithGoogle"))

test("China access is known before the user is shown as logged in", () => {
  assert.ok(listener.indexOf("await getCinaAccess(") > 0)
  assert.ok(listener.indexOf("setUser(profile)") > listener.lastIndexOf("await getCinaAccess("))
})

test("changing account clears the previous person at once and ignores late answers", () => {
  const firstAwait = listener.indexOf("await ", listener.indexOf("{"))
  assert.ok(listener.indexOf("setLoading(true)") > 0 && listener.indexOf("setLoading(true)") < firstAwait)
  assert.ok(listener.indexOf("setUser(null)") > 0 && listener.indexOf("setUser(null)") < firstAwait)
  assert.match(listener, /if \(!isCurrent\(\)\) return/)
})

test("guards rebuild the page for another account", async () => {
  for (const guard of ["auth-guard", "admin-guard", "china-guard"]) assert.match(await read(`components/auth/${guard}.tsx`), /<Fragment key=\{user\.id\}>/, guard)
})

test("the login page renews an expired session before sending people on", async () => {
  assert.match(await read("components/auth/role-redirect.tsx"), /renewSession\(\)\.then\(/)
})

test("a login that fails to load shows why", async () => {
  assert.match(listener, /catch[\s\S]*setSessionError\("Could not load your account\. Check your connection and try again\."\)/)
  assert.match(await read("components/auth/login-form.tsx"), /if \(sessionError\)/)
})

test("a renewed session reloads the page, because Next.js remembers the old redirect", async () => {
  assert.match(await read("components/auth/role-redirect.tsx"), /session === "renewed"\) window\.location\.replace\(target\)/)
})

test("a profile refused while another tab still holds the previous account is tried again", () => {
  assert.match(context, /"permission-denied"/)
  assert.match(listener, /await readProfile\(/)
})
