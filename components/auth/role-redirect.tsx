"use client"

import { useEffect } from "react"
import { useAuth } from "@/contexts/auth-context"
import { useRouter, useSearchParams } from "next/navigation"
import { getSafeNextPath } from "@/lib/app-routes"
import { BrandedAuthLoading } from "./branded-auth-loading"

export function RoleRedirect() {
  const { user, loading, chinaAccess, sessionError, renewSession } = useAuth()
  const router = useRouter()
  const searchParams = useSearchParams()

  useEffect(() => {
    if (loading || !user || sessionError) return
    let active = true
    // Cookie server bisa habis lebih dulu daripada login Firebase
    renewSession().then((session) => {
      if (!active || session === "failed") return
      const next = searchParams.get("next")
      // Tim Jastip Cina langsung masuk workspace Cina
      const target = user.role !== "admin" && chinaAccess && !next ? "/cina" : getSafeNextPath(next)
      // Next.js masih mengingat redirect ke /login dari sesi yang habis
      if (session === "renewed") window.location.replace(target)
      else router.replace(target)
    })
    return () => { active = false }
  }, [user, loading, sessionError, chinaAccess, renewSession, router, searchParams])

  if (loading) {
    return <BrandedAuthLoading message="Checking access..." />
  }

  return null
}
