import { NextResponse } from "next/server"
import { SESSION_COOKIE } from "@/lib/app-routes"
import { createSession, getUserRole, verifyFirebaseIdToken } from "@/lib/server-auth"

const MAX_AGE = 60 * 60 * 24

function sessionCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: MAX_AGE,
  }
}

// Cookie akun sebelumnya ikut dihapus supaya perannya tidak terpakai
function refuse(status: number) {
  const response = NextResponse.json({ ok: false }, { status })
  response.cookies.set(SESSION_COOKIE, "", { ...sessionCookieOptions(), maxAge: 0 })
  return response
}

export async function POST(request: Request) {
  let token = ""
  try {
    const body = await request.json()
    token = typeof body?.token === "string" ? body.token : ""
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 })
  }
  if (!token) return NextResponse.json({ ok: false }, { status: 400 })

  try {
    const claims = await verifyFirebaseIdToken(token)
    const role = await getUserRole(claims.sub, token)
    if (!role) return refuse(503)
    // Session outlives the 1h ID token on purpose: role was just verified server-side.
    const expiresAt = Math.floor(Date.now() / 1000) + MAX_AGE
    const response = NextResponse.json({ ok: true })
    response.cookies.set(SESSION_COOKIE, createSession(claims.sub, role, expiresAt), sessionCookieOptions())
    return response
  } catch {
    return refuse(401)
  }
}

export async function DELETE() {
  const response = NextResponse.json({ ok: true })
  response.cookies.set(SESSION_COOKIE, "", { ...sessionCookieOptions(), maxAge: 0 })
  return response
}
