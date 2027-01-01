// Nilainya tetap nama lama supaya logout juga membersihkan cookie lama
export const SESSION_COOKIE = "jastip_admin_session"

export type Role = "admin" | "user"

export const MEMBER_PATHS = [
  "/dashboard",
  "/periods",
  "/pendapatan",
  "/pengeluaran",
  "/analytics",
  "/uangkuh",
  "/settings",
] as const

export const OWNER_PATHS = ["/departures", "/jastipers/manage", "/users"] as const

const matches = (paths: readonly string[], pathname: string) =>
  paths.some((path) => pathname === path || pathname.startsWith(`${path}/`))

export function pathAccess(pathname: string): "public" | "member" | "owner" {
  if (matches(OWNER_PATHS, pathname)) return "owner"
  return matches(MEMBER_PATHS, pathname) ? "member" : "public"
}

export function getSafeNextPath(next: string | null | undefined): string {
  if (!next) return "/dashboard"
  // Browser membaca "\" sebagai "/" dan membuang karakter kontrol, jadi bisa menjadi "//situs-lain"
  if (!next.startsWith("/") || next.startsWith("//") || /[\\\x00-\x1f]/.test(next)) return "/dashboard"
  if (next.startsWith("/login")) return "/dashboard"
  return next
}

export async function readSession(value: string | undefined): Promise<{ uid: string; role: Role } | null> {
  const secret = process.env.ADMIN_SESSION_SECRET
  if (!value || !secret || secret.length < 32) return null
  const [payload, signature, extra] = value.split(".")
  if (!payload || !signature || extra) return null
  try {
    const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["verify"])
    const actual = Uint8Array.from(atob(signature.replace(/-/g, "+").replace(/_/g, "/")), (character) => character.charCodeAt(0))
    if (!await crypto.subtle.verify("HMAC", key, actual, new TextEncoder().encode(payload))) return null
    const decoded = JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/"))) as { exp?: number; role?: string; uid?: string }
    if (typeof decoded.uid !== "string" || typeof decoded.exp !== "number" || decoded.exp <= Math.floor(Date.now() / 1000)) return null
    if (decoded.role !== "admin" && decoded.role !== "user") return null
    return { uid: decoded.uid, role: decoded.role }
  } catch {
    return null
  }
}
