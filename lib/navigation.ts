import type { Role } from "./app-routes"

export interface NavItem {
  name: string
  href?: string
  children?: { name: string; href: string }[]
}

export function navigationFor(role: Role, chinaAccess: boolean): NavItem[] {
  const isOwner = role === "admin"
  return [
    { name: "Dashboard", href: "/dashboard" },
    { name: "Trips", href: "/trips" },
    { name: "Unpaid", href: "/trips/unpaid" },
    { name: "Analytics", href: "/analytics" },
    { name: "Uangkuh", href: "/uangkuh" },
    ...(isOwner
      ? [{
          name: "My site",
          children: [
            { name: "Departures", href: "/departures" },
            { name: "Jastipers", href: "/jastipers/manage" },
          ],
        }]
      : []),
    ...(chinaAccess ? [{ name: "China jastip", href: "/cina" }] : []),
    ...(isOwner ? [{ name: "Users", href: "/users" }] : []),
    { name: "Settings", href: "/settings" },
  ]
}

// Halaman satu trip tetap menyorot menu Trips, tapi Unpaid punya menunya sendiri
export const isActivePath = (pathname: string, href: string) =>
  pathname === href || (href === "/trips" && pathname.startsWith("/trips/") && pathname !== "/trips/unpaid")
