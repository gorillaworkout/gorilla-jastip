import test from "node:test"
import assert from "node:assert/strict"
import { createHmac } from "node:crypto"
import ts from "typescript"
import { read } from "./english-scan.mjs"

process.env.ADMIN_SESSION_SECRET = "test-secret-that-is-long-enough-123456"
process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID = "demo"

const load = async (path) => {
  const { outputText } = ts.transpileModule(await read(path), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } })
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`)
}
const now = Math.floor(Date.now() / 1000)

test("paths are split between members and the owner", async () => {
  const { pathAccess } = await load("lib/app-routes.ts")
  const expected = { "/trips": "member", "/trips/x": "member", "/trips/unpaid": "member", "/order/x": "public", "/jastip-app": "public", "/uangkuh": "member", "/dashboard": "member", "/settings": "member", "/departures": "owner", "/jastipers/manage": "owner", "/users": "owner", "/jastipers": "public", "/": "public", "/cina/dashboard": "public" }
  for (const [path, access] of Object.entries(expected)) assert.equal(pathAccess(path), access, path)
})

test("middleware runs on every member and owner path", async () => {
  const { MEMBER_PATHS, OWNER_PATHS } = await load("lib/app-routes.ts")
  const middleware = await read("middleware.ts")
  for (const path of [...MEMBER_PATHS, ...OWNER_PATHS]) {
    assert.ok(middleware.includes(`"${path}"`) && middleware.includes(`"${path}/:path*"`), path)
  }
})

test("a session keeps its role and cannot be edited", async () => {
  const { readSession } = await load("lib/app-routes.ts")
  const { createSession } = await load("lib/server-auth.ts")
  const cookie = createSession("ana", "user", now + 60)
  assert.deepEqual(await readSession(cookie), { uid: "ana", role: "user" })
  assert.deepEqual(await readSession(createSession("boss", "admin", now + 60)), { uid: "boss", role: "admin" })
  const forged = Buffer.from(JSON.stringify({ uid: "ana", role: "admin", exp: now + 60 })).toString("base64url")
  assert.equal(await readSession(`${forged}.${cookie.split(".")[1]}`), null)
  assert.equal(await readSession(createSession("ana", "user", now - 60)), null)
  assert.equal(await readSession(undefined), null)
})

test("old sessions without a role are refused", async () => {
  const { readSession } = await load("lib/app-routes.ts")
  const payload = Buffer.from(JSON.stringify({ uid: "ana", exp: now + 60 })).toString("base64url")
  const signature = createHmac("sha256", process.env.ADMIN_SESSION_SECRET).update(payload).digest("base64url")
  assert.equal(await readSession(`${payload}.${signature}`), null)
})

test("the role comes from the profile, and a failed lookup gives no role", async (t) => {
  const { getUserRole } = await load("lib/server-auth.ts")
  const answer = (status, role) => t.mock.method(globalThis, "fetch", async () => new Response(JSON.stringify({ fields: { role: { stringValue: role } } }), { status }))
  answer(200, "admin"); assert.equal(await getUserRole("u", "t"), "admin")
  answer(200, "user"); assert.equal(await getUserRole("u", "t"), "user")
  answer(200, "something"); assert.equal(await getUserRole("u", "t"), "user")
  answer(404); assert.equal(await getUserRole("u", "t"), "user")
  answer(403); assert.equal(await getUserRole("u", "t"), null)
  answer(500); assert.equal(await getUserRole("u", "t"), null)
})

test("a failed session keeps people on the login page instead of redirecting forever", async () => {
  assert.match(await read("components/auth/role-redirect.tsx"), /if \(loading \|\| !user \|\| sessionError\) return/)
  assert.doesNotMatch(await read("components/auth/login-form.tsx"), /router\.replace|RoleError/)
  assert.match(await read("contexts/auth-context.tsx"), /The server could not start your session\. Log in again in a minute\./)
})

test("login never sends people to another website", async () => {
  const { getSafeNextPath } = await load("lib/app-routes.ts")
  for (const next of ["/\\evil.com", "//evil.com", "https://evil.com", "/\t/evil.com", "/\n/evil.com", "/login?next=/x", null]) {
    assert.equal(getSafeNextPath(next), "/dashboard", String(next))
  }
  assert.equal(getSafeNextPath("/trips?tab=1"), "/trips?tab=1")
})

test("a refused session also clears the previous account's cookie", async () => {
  const route = await read("app/api/auth/session/route.ts")
  const post = route.slice(route.indexOf("export async function POST"), route.indexOf("export async function DELETE"))
  assert.match(post, /return refuse\(503\)/)
  assert.match(post, /return refuse\(401\)/)
})
