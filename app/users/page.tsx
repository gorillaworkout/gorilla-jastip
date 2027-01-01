"use client"

import { useEffect, useMemo, useState } from "react"
import { AdminGuard } from "@/components/auth/admin-guard"
import { MobileHeader } from "@/components/layout/mobile-header"
import { Sidebar } from "@/components/layout/sidebar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { plural } from "@/lib/plural"
import { listUsers, summarizeUsers, type SiteUser } from "@/lib/usage"

const formatDate = (date: Date | null, empty: string) =>
  date ? date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : empty

function UsersContent() {
  const [users, setUsers] = useState<SiteUser[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [search, setSearch] = useState("")

  useEffect(() => {
    let active = true
    setFailed(false)
    listUsers()
      .then((rows) => { if (active) setUsers(rows) })
      .catch((error) => {
        console.error("Could not load users:", error)
        if (active) setFailed(true)
      })
    return () => { active = false }
  }, [attempt])

  const summary = useMemo(() => summarizeUsers(users ?? [], new Date()), [users])
  const term = search.trim().toLowerCase()
  const visible = (users ?? []).filter((user) => `${user.name} ${user.email}`.toLowerCase().includes(term))

  return (
    <div className="flex min-h-[100dvh] bg-muted/20">
      <Sidebar />
      <main className="min-w-0 flex-1 overflow-auto">
        <MobileHeader title="Users" />
        <div className="admin-page">
          <header className="admin-page-header">
            <h1 className="text-3xl font-bold tracking-tight">Users</h1>
          </header>
          <p className="max-w-prose text-sm text-muted-foreground">Counts update when a user opens the site or adds a period or product. Their customers, products and amounts stay private.</p>

          {failed ? (
            <div role="alert" className="space-y-3">
              <p className="text-sm text-destructive">Could not load users.</p>
              <Button variant="outline" onClick={() => setAttempt((n) => n + 1)}>Try again</Button>
            </div>
          ) : !users ? (
            <p role="status" className="text-sm text-muted-foreground">Loading users…</p>
          ) : (
            <>
              <dl className="grid grid-cols-1 divide-y rounded-lg border bg-background sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                {([["Users", summary.total], ["Active in the last 30 days", summary.activeLast30Days], ["With at least one period", summary.withTrips]] as const).map(([label, value]) => (
                  <div key={label} className="flex items-center justify-between gap-3 p-4 sm:block">
                    <dt className="text-sm text-muted-foreground">{label}</dt>
                    <dd className="text-2xl font-bold tabular-nums sm:mt-1">{value}</dd>
                  </div>
                ))}
              </dl>

              <Input type="search" aria-label="Search by name or email" placeholder="Search by name or email" className="h-11 max-w-sm bg-background" value={search} onChange={(e) => setSearch(e.target.value)} />

              {visible.length === 0 ? (
                <p className="text-sm text-muted-foreground">{term ? "No users match this search." : "No users yet."}</p>
              ) : (
                <>
                  <ul className="divide-y rounded-lg border bg-background md:hidden">
                    {visible.map((user) => (
                      <li key={user.id} className="space-y-1 p-4 text-sm">
                        <p className="flex items-center gap-2 font-medium"><span className="min-w-0 break-words">{user.name || "No name"}</span>{user.role === "admin" && <Badge variant="secondary">Owner</Badge>}</p>
                        <p className="break-all text-muted-foreground">{user.email}</p>
                        <p>{plural(user.tripCount, "period")}, {plural(user.productCount, "product")}</p>
                        <p className="text-muted-foreground">Last active: {formatDate(user.lastActiveAt, "Not yet")}</p>
                        <p className="text-muted-foreground">Joined: {formatDate(user.joinedAt, "Unknown")}</p>
                      </li>
                    ))}
                  </ul>
                  <div className="hidden overflow-x-auto rounded-lg border bg-background md:block">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b text-muted-foreground">
                        <tr>
                          {["Name", "Email", "Joined", "Last active"].map((name) => <th key={name} scope="col" className="px-4 py-3 font-medium">{name}</th>)}
                          {["Periods", "Products"].map((name) => <th key={name} scope="col" className="px-4 py-3 text-right font-medium">{name}</th>)}
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {visible.map((user) => (
                          <tr key={user.id}>
                            <td className="px-4 py-3 font-medium">{user.name || "No name"}{user.role === "admin" && <Badge variant="secondary" className="ml-2">Owner</Badge>}</td>
                            <td className="break-all px-4 py-3">{user.email}</td>
                            <td className="whitespace-nowrap px-4 py-3">{formatDate(user.joinedAt, "Unknown")}</td>
                            <td className="whitespace-nowrap px-4 py-3">{formatDate(user.lastActiveAt, "Not yet")}</td>
                            <td className="px-4 py-3 text-right tabular-nums">{user.tripCount}</td>
                            <td className="px-4 py-3 text-right tabular-nums">{user.productCount}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </main>
    </div>
  )
}

export default function UsersPage() {
  return <AdminGuard><UsersContent /></AdminGuard>
}
