import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"
import { SESSION_COOKIE, pathAccess, readSession } from "@/lib/app-routes"

export async function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl

  const access = pathAccess(pathname)
  if (access === "public") {
    return NextResponse.next()
  }

  const session = await readSession(request.cookies.get(SESSION_COOKIE)?.value)
  if (session) {
    if (access === "owner" && session.role !== "admin") {
      return NextResponse.redirect(new URL("/dashboard", request.url))
    }
    return NextResponse.next()
  }

  const loginUrl = request.nextUrl.clone()
  loginUrl.pathname = "/login"
  loginUrl.search = ""
  loginUrl.searchParams.set("next", `${pathname}${search}`)
  return NextResponse.redirect(loginUrl)
}

export const config = {
  matcher: [
    "/dashboard",
    "/dashboard/:path*",
    "/periods",
    "/periods/:path*",
    "/pendapatan",
    "/pendapatan/:path*",
    "/pengeluaran",
    "/pengeluaran/:path*",
    "/settings",
    "/settings/:path*",
    "/analytics",
    "/analytics/:path*",
    "/departures",
    "/departures/:path*",
    "/jastipers/manage",
    "/jastipers/manage/:path*",
    "/users",
    "/users/:path*",
    "/uangkuh",
    "/uangkuh/:path*",
  ],
}
