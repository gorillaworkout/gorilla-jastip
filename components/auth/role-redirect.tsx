"use client"

import { useEffect } from "react"
import { useAuth } from "@/contexts/auth-context"
import { useRouter, useSearchParams } from "next/navigation"
import { getSafeNextPath } from "@/lib/app-routes"
import { BrandedAuthLoading } from "./branded-auth-loading"

export function RoleRedirect() {
  const { user, loading, chinaAccess, sessionError } = useAuth()
  const router = useRouter()
  const searchParams = useSearchParams()

  useEffect(() => {
    if (!loading && user && !sessionError) {
      const next = searchParams.get("next")
      // Tim Jastip Cina langsung masuk workspace Cina
      if (user.role !== "admin" && chinaAccess && !next) router.replace("/cina")
      else router.replace(getSafeNextPath(next))
    }
  }, [user, loading, sessionError, chinaAccess, router, searchParams])

  if (loading) {
    return <BrandedAuthLoading message="Checking access..." />
  }

  return null
}
