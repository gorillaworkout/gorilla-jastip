# SaaS Workspaces Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every Google login gets a private jastip workspace, and the owner gets a Users page showing who uses the site.

**Architecture:** Jastip data moves from four shared top-level collections to `workspaces/{uid}/…`, reached only through `lib/workspace.ts` and enforced by Firestore rules. The signed session cookie carries the role, so middleware can separate member pages from owner pages. Each browser writes its own usage counts to `users/{uid}`, which only that user and the owner can read.

**Tech Stack:** Next.js 15 App Router, TypeScript, Firebase Auth and Firestore, `node --test`, Firestore emulator with `@firebase/rules-unit-testing`.

**Spec:** `docs/superpowers/specs/2027-01-01-saas-design.md`

## Global Constraints

- UI text in English; code comments in Indonesian and only where the reason is not obvious.
- Stored values, routes and Rp `id-ID` formatting stay unchanged; dates use `en-GB`.
- Roles stay `"admin"` (the owner) and `"user"`. No user can change their own role.
- Users page shows counts only: never customers, products or amounts.
- No existing Firestore document is deleted.
- Nothing is pushed or deployed before Task 7. Rules and app go live only with the owner's OK.

## Review Focus

- A new user with no periods opens every member page: each shows an empty state, no error (Task 4).
- The data copy is interrupted or run twice: no duplicates, and edits made since are not overwritten (Task 5).
- The server cannot create a session: the login page shows the reason instead of redirecting forever (Task 3).
- Two people log in one after the other on the same browser: the second sees none of the first one's data (Task 7).
- A China team member logs in: they still land on `/cina` (Task 3).

## File Structure

| File | Responsibility |
|---|---|
| `lib/workspace.ts` (new) | The only place that builds workspace paths |
| `lib/app-routes.ts` (renamed from `lib/admin-routes.ts`) | Member and owner paths, session cookie check |
| `lib/server-auth.ts` | Token check, role lookup, session signing |
| `lib/usage.ts` (new) | Write own usage counts, list users for the owner |
| `lib/move-data.ts` (new) | Copy the owner's old data into their workspace |
| `lib/navigation.ts` (new) | Menu items per role |
| `app/users/page.tsx` (new) | Owner's Users page |
| `tests/rules/workspace.test.mjs` (new) | Proof that people cannot reach each other's data |

---

### Task 1: Rules that separate each person's data

**Files:**
- Modify: `firestore.rules`, `package.json`, `tests/security-regression.test.mjs`
- Test: `tests/rules/workspace.test.mjs`

**Interfaces:**
- Produces: readable and writable paths `workspaces/{uid}/{periods|periodItems|expenses|incomes}/{id}`; `users/{uid}` fields `lastActiveAt: timestamp`, `tripCount: int`, `productCount: int`; `npm run test:rules`.

- [ ] **Step 1: Add the test tool.** Install `@firebase/rules-unit-testing` as a dev dependency (version whose peer matches the installed `firebase` major) and add the script `"test:rules": "firebase emulators:exec --only firestore --project demo-rules \"node --test tests/rules/*.test.mjs\""`. `npm test` stays unchanged.

- [ ] **Step 2: Write the failing tests.** Seed with `withSecurityRulesDisabled`: users `ana` and `budi` with role `user`, `owner` with role `admin`, and one document in each of Ana's four collections. Every token includes an email.

```js
const NAMES = ["periods", "periodItems", "expenses", "incomes"]
for (const name of NAMES) {
  test(`${name}: only its owner can use it`, async () => {
    const path = `workspaces/ana/${name}/x`
    await assertSucceeds(getDoc(doc(as("ana"), path)))
    await assertSucceeds(setDoc(doc(as("ana"), path), { a: 1 }))
    for (const other of ["budi", "owner"]) {
      await assertFails(getDoc(doc(as(other), path)))
      await assertFails(getDocs(collection(as(other), `workspaces/ana/${name}`)))
      await assertFails(setDoc(doc(as(other), path), { a: 2 }))
      await assertFails(deleteDoc(doc(as(other), path)))
    }
    await assertFails(getDoc(doc(anonymous(), path)))
    await assertFails(getDocs(collectionGroup(as("budi"), name)))
  })
}
test("unknown workspace collections are refused", async () => {
  await assertFails(setDoc(doc(as("ana"), "workspaces/ana/other/x"), { a: 1 }))
})
test("only the owner lists users", async () => {
  await assertSucceeds(getDocs(collection(as("owner"), "users")))
  await assertFails(getDocs(collection(as("ana"), "users")))
  await assertFails(getDoc(doc(as("ana"), "users/budi")))
})
test("a user updates only their own usage", async () => {
  const usage = { lastActiveAt: serverTimestamp(), tripCount: 1, productCount: 2 }
  await assertSucceeds(updateDoc(doc(as("ana"), "users/ana"), usage))
  await assertFails(updateDoc(doc(as("budi"), "users/ana"), usage))
  await assertFails(updateDoc(doc(as("ana"), "users/ana"), { role: "admin" }))
  await assertFails(updateDoc(doc(as("ana"), "users/ana"), { email: "someone@else.id" }))
  await assertFails(updateDoc(doc(as("ana"), "users/ana"), { ...usage, tripCount: -1 }))
})
test("a new profile must use its own email and the user role", async () => {
  const profile = { id: "cici", email: "cici@x.id", name: "Cici", role: "user", createdAt: new Date() }
  await assertFails(setDoc(doc(as("cici"), "users/cici"), { ...profile, email: "ana@x.id" }))
  await assertFails(setDoc(doc(as("cici"), "users/cici"), { ...profile, role: "admin" }))
  await assertSucceeds(setDoc(doc(as("cici"), "users/cici"), profile))
})
test("old shared data stays closed to users", async () => {
  await assertFails(getDocs(collection(as("ana"), "periods")))
})
```

- [ ] **Step 3: Run** `npm run test:rules`. Expected: FAIL with `PERMISSION_DENIED` on Ana's own workspace.

- [ ] **Step 4: Change the rules.** Keep the four old collections as they are for now.

```
match /users/{userId} {
  allow read: if request.auth != null && (request.auth.uid == userId || isAdmin());
  allow create: if request.auth != null && request.auth.uid == userId
    && request.resource.data.keys().hasOnly(['id', 'email', 'name', 'role', 'createdAt'])
    && request.resource.data.email == request.auth.token.email
    && request.resource.data.role == "user";
  allow update: if request.auth != null && request.auth.uid == userId
    && request.resource.data.role == resource.data.role
    && request.resource.data.diff(resource.data).affectedKeys().hasOnly(['lastActiveAt', 'tripCount', 'productCount'])
    && request.resource.data.lastActiveAt == request.time
    && request.resource.data.tripCount is int && request.resource.data.tripCount >= 0
    && request.resource.data.productCount is int && request.resource.data.productCount >= 0;
  allow delete: if false;
}
match /workspaces/{workspaceId}/{name}/{document} {
  allow read, write: if request.auth != null && request.auth.uid == workspaceId
    && name in ['periods', 'periodItems', 'expenses', 'incomes'];
}
```

- [ ] **Step 5: Run** `npm run test:rules` and `npm test`. Expected: both PASS.
- [ ] **Step 6: Commit** `feat(rules): private workspace per account`.

### Task 2: Read and write jastip data in the workspace

**Files:**
- Create: `lib/workspace.ts`
- Modify: `lib/periods-service.ts`, `lib/expenses-service.ts`, `lib/incomes-service.ts`, `components/uangkuh/jastip-profit.tsx`, `tests/data-correctness.test.mjs`
- Test: `tests/workspace.test.mjs`

**Interfaces:**
- Produces: `type WorkspaceCollection = "periods" | "periodItems" | "expenses" | "incomes"`; `workspaceCollection(name: WorkspaceCollection): CollectionReference`; `workspaceDoc(name: WorkspaceCollection, id: string): DocumentReference`. Both use `auth.currentUser.uid` and throw `"You are not logged in. Log in first."` without a login. Public methods of the three services keep their signatures.

- [ ] **Step 1: Write the failing test.**

```js
const files = ["lib/periods-service.ts", "lib/expenses-service.ts", "lib/incomes-service.ts", "components/uangkuh/jastip-profit.tsx"]
test("jastip data is only reached through the workspace", async () => {
  for (const file of files) assert.doesNotMatch(await read(file), /collection\(\s*(db|store)|doc\(\s*db/, file)
})
test("loading one period reads only that period's products", async () => {
  const source = await read("lib/periods-service.ts")
  const body = source.slice(source.indexOf("static async getPeriodItems"), source.indexOf("static async updatePeriodStatistics"))
  assert.match(body, /where\("periodId", "==", periodId\)/)
})
```

- [ ] **Step 2: Run** `node --test tests/workspace.test.mjs`. Expected: FAIL on `lib/periods-service.ts`.
- [ ] **Step 3: Create `lib/workspace.ts`** and replace every `collection(db, …)` and `doc(db, …)` in the three services. Remove both `checkOwner` methods, because the path and rules now do that job; a missing document still gives `"Expense not found."` or `"Income not found."`.
- [ ] **Step 4: Make `getPeriodItems` query by `periodId`** instead of loading every product, and make `jastip-profit.tsx` call `PeriodsService.getPeriodItems`.
- [ ] **Step 5: Update the delete test** in `tests/data-correctness.test.mjs`: `deletePeriod` still covers `periodItems`, `incomes` and `expenses`, and deletes the period last.
- [ ] **Step 6: Run** `npm test` and `npm run typecheck`. Expected: tests PASS, no new type errors.
- [ ] **Step 7: Commit** `feat: store jastip data in the user's workspace`.

### Task 3: Let every Google account in

**Files:**
- Rename: `lib/admin-routes.ts` to `lib/app-routes.ts`
- Modify: `lib/server-auth.ts`, `app/api/auth/session/route.ts`, `middleware.ts`, `contexts/auth-context.tsx`, `components/auth/role-redirect.tsx`, `components/auth/login-form.tsx`, `app/login/page.tsx`, `app/privacy/page.tsx`, `tests/security-regression.test.mjs`, `tests/session-lifetime.test.mjs`
- Test: `tests/app-routes.test.mjs`

**Interfaces:**
- Produces: `type Role = "admin" | "user"`; `MEMBER_PATHS` = `/dashboard /periods /pendapatan /pengeluaran /analytics /uangkuh /settings`; `OWNER_PATHS` = `/departures /jastipers/manage /users`; `pathAccess(pathname: string): "public" | "member" | "owner"`; `readSession(cookie: string | undefined): Promise<{ uid: string; role: Role } | null>`; `createSession(uid: string, role: Role, expiresAt: number): string`; `getUserRole(uid: string, token: string): Promise<Role | null>`.
- `getUserRole` returns `"user"` when the profile does not exist yet (HTTP 404) and `null` on any other failure. `authenticateAdminRequest` keeps requiring `"admin"`, so AI import stays owner-only.

- [ ] **Step 1: Write the failing tests.**

```js
test("paths are split between members and the owner", () => {
  assert.equal(pathAccess("/periods"), "member")
  assert.equal(pathAccess("/uangkuh"), "member")
  assert.equal(pathAccess("/departures"), "owner")
  assert.equal(pathAccess("/jastipers/manage"), "owner")
  assert.equal(pathAccess("/users"), "owner")
  assert.equal(pathAccess("/jastipers"), "public")
  assert.equal(pathAccess("/"), "public")
})
test("a session keeps its role and cannot be edited", async () => {
  const cookie = createSession("ana", "user", future)
  assert.deepEqual(await readSession(cookie), { uid: "ana", role: "user" })
  const forged = Buffer.from(JSON.stringify({ uid: "ana", role: "admin", exp: future })).toString("base64url")
  assert.equal(await readSession(`${forged}.${cookie.split(".")[1]}`), null)
  assert.equal(await readSession(createSession("ana", "user", past)), null)
})
test("old sessions without a role are refused", async () => {
  assert.equal(await readSession(signedPayloadWithoutRole), null)
})
```

- [ ] **Step 2: Run** `node --test tests/app-routes.test.mjs`. Expected: FAIL, `lib/app-routes.ts` not found.
- [ ] **Step 3: Implement the interfaces above.** The session route returns 401 for a bad token, 503 when `getUserRole` is `null`, otherwise sets the cookie with the role.
- [ ] **Step 4: Middleware.** No session on a member or owner path goes to `/login?next=…`. A `user` session on an owner path goes to `/dashboard`. Add `/users` and `/users/:path*` to the matcher.
- [ ] **Step 5: Login.** When the session request fails for any role, set `sessionError` to `"The server could not start your session. Log in again in a minute."` and keep the person on `/login`; `RoleRedirect` and `LoginForm` never redirect while `sessionError` is set. Otherwise: China team members without a `next` go to `/cina`, everyone else to `getSafeNextPath(next)`. `LoginForm` no longer shows `RoleError` to users.
- [ ] **Step 6: Copy.** Login page: `Admin dashboard` becomes `Jastip profit tracker`, `Sign in to the admin panel` becomes `Log in with Google to track your own trips`. Privacy page gains a section `Accounts and stored data`: `Your trips, customers and money records are stored in your own account. Other users cannot see them. We run the database, so we can technically access stored data, and we do so only to keep the service working or when you ask for help. We can see your name, email, last visit and how many periods and products you have.`
- [ ] **Step 7: Run** `npm test` and `npm run typecheck`. Expected: PASS, no new type errors.
- [ ] **Step 8: Commit** `feat: open the jastip app to every Google account`.

### Task 4: Menus and pages per role

**Files:**
- Create: `lib/navigation.ts`
- Modify: `components/layout/sidebar.tsx`, `app/dashboard/page.tsx`, `app/periods/page.tsx`, `app/pendapatan/page.tsx`, `app/pengeluaran/page.tsx`, `app/analytics/page.tsx`, `app/uangkuh/page.tsx`, `app/settings/page.tsx`
- Test: `tests/menu.test.mjs`

**Interfaces:**
- Consumes: `Role` from Task 3.
- Produces: `navigationFor(role: Role, chinaAccess: boolean): NavItem[]` with `NavItem = { name: string; href?: string; children?: { name: string; href: string }[] }`. Icons stay in `sidebar.tsx`, looked up by name.

- [ ] **Step 1: Write the failing tests.**

```js
const names = (role, china) => navigationFor(role, china).map((i) => i.name)
test("menus follow the role", () => {
  assert.deepEqual(names("user", false), ["Dashboard", "Jastip", "Uangkuh", "Settings"])
  assert.deepEqual(names("user", true), ["Dashboard", "Jastip", "Uangkuh", "China jastip", "Settings"])
  assert.deepEqual(names("admin", true), ["Dashboard", "Jastip", "Uangkuh", "My site", "China jastip", "Users", "Settings"])
})
test("periods come first and my site holds the public pages", () => {
  const menu = navigationFor("admin", true)
  assert.deepEqual(menu.find((i) => i.name === "Jastip").children.map((c) => c.name), ["Periods", "Expenses", "Income", "Analytics"])
  assert.deepEqual(menu.find((i) => i.name === "My site").children.map((c) => c.href), ["/departures", "/jastipers/manage"])
})
test("member pages need a login, not the owner role", async () => {
  for (const page of ["dashboard", "periods", "pendapatan", "pengeluaran", "analytics", "uangkuh", "settings"]) {
    const source = await read(`app/${page}/page.tsx`)
    assert.match(source, /<AuthGuard>/, page)
    assert.doesNotMatch(source, /AdminGuard/, page)
  }
})
```

- [ ] **Step 2: Run** `node --test tests/menu.test.mjs`. Expected: FAIL, `lib/navigation.ts` not found.
- [ ] **Step 3: Implement** `navigationFor` and use it in the sidebar. Show the logo once in the mobile menu. Swap `AdminGuard` for `AuthGuard` on the seven member pages; Departures and Jastipers keep `AdminGuard`.
- [ ] **Step 4: Hide owner parts from users.** Dashboard: the China card needs `chinaAccess`; the Jastipers number and card need `admin`. Uangkuh: the photo and PDF import needs `admin`. Settings: show `Access` only to the owner and rename `Admin session` to `Session`.
- [ ] **Step 5: First visit.** With no periods, Dashboard shows `Start with your first trip.`, `Add a period, then its products, to see your profit.` and a `Create a period` button to `/periods`. Periods, Expenses, Income and Analytics each show an empty state without an error message.
- [ ] **Step 6: Run** `npm test` and `npm run typecheck`, then open all seven pages as a new user against the emulator at 1280 and 360 px. Expected: PASS, no console errors, no owner menus.
- [ ] **Step 7: Commit** `feat: show each role only its own menus`.

### Task 5: Move the owner's existing data

**Files:**
- Create: `lib/move-data.ts`, `components/dashboard/move-data-card.tsx`
- Modify: `app/dashboard/page.tsx`
- Test: `tests/move-data.test.mjs`

**Interfaces:**
- Consumes: `WorkspaceCollection`, `workspaceCollection`, `workspaceDoc` from Task 2.
- Produces: `missingIds(oldIds: string[], newIds: string[]): string[]`; `moveOldData(): Promise<Record<WorkspaceCollection, { old: number; copied: number; skipped: number }>>`; `hasDataToMove(): Promise<boolean>`.

- [ ] **Step 1: Write the failing tests.** `missingIds(["a","b","c"], ["b"])` equals `["a","c"]`; `missingIds(["a"], ["a"])` equals `[]`. Source check: `lib/move-data.ts` contains no `deleteDoc` or `.delete(`.
- [ ] **Step 2: Run** `node --test tests/move-data.test.mjs`. Expected: FAIL, file not found.
- [ ] **Step 3: Implement.** Read old and new ids from the server, copy only missing documents with the same id and all fields, in batches of at most 400. Copy `periodItems`, `expenses` and `incomes` first, then all `periods` in one final batch. `hasDataToMove()` is true while old periods exist and none of their ids is in the workspace: an interrupted copy can be resumed, and deleting one trip later does not bring the card back.
- [ ] **Step 4: Add the card**, shown only to `admin` while `hasDataToMove()` is true: title `Move your jastip data`, text `Your trips from before are still in the old shared storage. Copy them into your own workspace. The originals are kept as a backup.`, button `Copy my data`. When done it shows the number copied per collection and reloads the numbers.
- [ ] **Step 5: Check on the emulator** with two old periods. Copy; compare counts and total revenue, profit and expenses old against new. Edit a copied product, run again: 0 copied and the edit is kept. Delete one copied period, reload: the card stays hidden.
- [ ] **Step 6: Run** `npm test` and `npm run typecheck`. Expected: PASS.
- [ ] **Step 7: Commit** `feat: copy the owner's old jastip data into their workspace`.

### Task 6: Users page

**Files:**
- Create: `lib/usage.ts`, `app/users/page.tsx`
- Modify: `contexts/auth-context.tsx`
- Test: `tests/usage.test.mjs`

**Interfaces:**
- Consumes: `workspaceCollection` from Task 2.
- Produces: `interface SiteUser { id: string; name: string; email: string; role: Role; joinedAt: Date | null; lastActiveAt: Date | null; tripCount: number; productCount: number }`; `isUsageDue(lastActiveAt: Date | null, now: Date): boolean`; `recordUsage(uid: string): Promise<void>`; `listUsers(): Promise<SiteUser[]>`; `summarizeUsers(users: SiteUser[], now: Date): { total: number; activeLast30Days: number; withTrips: number }`.

- [ ] **Step 1: Write the failing tests.** `isUsageDue`: `null` is true, 59 minutes ago is false, 61 minutes ago is true. `summarizeUsers` with users last active today, 31 days ago and never, where only the first has trips, returns `{ total: 3, activeLast30Days: 1, withTrips: 1 }`. Source check: `app/users/page.tsx` uses `<AdminGuard>` and does not import `periods-service`.
- [ ] **Step 2: Run** `node --test tests/usage.test.mjs`. Expected: FAIL, `lib/usage.ts` not found.
- [ ] **Step 3: Implement.** `recordUsage` counts own periods and products with `getCountFromServer` and updates `lastActiveAt: serverTimestamp()`, `tripCount`, `productCount`. `AuthProvider` calls it after login when `isUsageDue`, without waiting; a failure is logged and never blocks login.
- [ ] **Step 4: Build the page.** Title `Users`, three numbers (`Users`, `Active in the last 30 days`, `With at least one period`), search by name or email, newest activity first. Columns `Name`, `Email`, `Joined`, `Last active`, `Periods`, `Products`; `Not yet` when there is no visit recorded. Stacked rows on mobile. Note under the title: `Counts update when a user opens the site. Their customers, products and amounts stay private.` Failed load shows `Could not load users.` and `Try again`.
- [ ] **Step 5: Run** `npm test`, `npm run test:rules` and `npm run typecheck`. Expected: PASS.
- [ ] **Step 6: Commit** `feat: show the owner who uses the site`.

### Task 7: Full check and launch

**Files:**
- Modify: `firestore.rules`, `tests/security-regression.test.mjs`, `tests/rules/workspace.test.mjs`

- [ ] **Step 1: Two-account check on the emulator.** In one browser, Ana adds a period, a product, an expense and an income. Log out, log in as Budi: all pages and Uangkuh are empty, and opening Ana's period id directly shows nothing. Budi opening `/users` or `/departures` lands on `/dashboard`. The owner sees both in Users with counts 1 and 1 for Ana.
- [ ] **Step 2: Run everything:** `npm test`, `npm run test:rules`, `npm run typecheck`, `npm run build`. Expected: PASS, no new type errors.
- [ ] **Step 3: Ask the owner for the OK to go live**, then back up: export the four old collections to a file outside the repository.
- [ ] **Step 4: Go live in this order.** `firebase deploy --only firestore:rules`, then push `main` and wait for Vercel. The new rules keep the old app working in between.
- [ ] **Step 5: The owner logs in and presses `Copy my data`.** Compare product count, revenue and profit in Analytics with the values from before.
- [ ] **Step 6: Make the old collections read-only.** Add the failing rules test first (`owner` can read `periods/old`, cannot write it), then change `periods`, `periodItems`, `expenses`, `incomes` and `monthly-expenses` to `allow read: if isAdmin(); allow write: if false;` and remove `validMonthlyExpense`. Update the two assertions in `tests/security-regression.test.mjs`. Run `npm test` and `npm run test:rules`, commit, deploy the rules.
- [ ] **Step 7: Live check** with the owner's account and one second Google account: separate data, correct menus, both listed in Users.

**Undo:** before Step 6, revert the app commits and push; the old collections are untouched, but anything entered after the launch exists only in the workspaces.
