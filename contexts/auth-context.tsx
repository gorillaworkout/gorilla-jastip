"use client"

import type React from "react"
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react"
import { 
  type User as FirebaseUser, 
  signInWithPopup, 
  GoogleAuthProvider, 
  signOut, 
  onAuthStateChanged 
} from "firebase/auth"
import { doc, getDoc, setDoc } from "firebase/firestore"
import { auth, db, isFirebaseConfigured } from "@/lib/firebase"
import { isUsageDue, trackUsage } from "@/lib/usage"
import type { User } from "@/lib/types"
import { getCinaAccess } from "@/lib/cina-service"

interface AuthContextType {
  user: User | null
  firebaseUser: FirebaseUser | null
  loading: boolean
  sessionError: string
  chinaAccess: boolean
  loginWithGoogle: () => Promise<void>
  logout: () => Promise<void>
  renewSession: () => Promise<"active" | "renewed" | "failed">
  isConfigured: boolean
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

// Cache Firestore dipakai bersama antar tab: tab lain bisa masih memakai akun
// sebelumnya sekitar satu detik, dan selama itu profil akun baru ditolak.
async function readProfile(uid: string) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await getDoc(doc(db!, "users", uid))
    } catch (error) {
      if (attempt === 5 || (error as { code?: string }).code !== "permission-denied") throw error
      await new Promise((resolve) => setTimeout(resolve, 1000))
    }
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null)
  const [loading, setLoading] = useState(true)
  const [sessionError, setSessionError] = useState("")
  const [chinaAccess, setChinaAccess] = useState(false)
  const sessionStartedAt = useRef(0)

  // Tanpa sesi server, middleware selalu mengembalikan ke /login
  const startSession = useCallback(async (firebaseUser: FirebaseUser) => {
    let ok = false
    try {
      const token = await firebaseUser.getIdToken()
      const response = await fetch("/api/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      })
      ok = response.ok
    } catch (error) {
      console.error("Error starting the server session:", error)
    }
    if (auth?.currentUser?.uid === firebaseUser.uid) {
      sessionStartedAt.current = ok ? Date.now() : 0
      setSessionError(ok ? "" : "The server could not start your session. Log in again in a minute.")
    }
    return ok
  }, [])

  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      setLoading(false)
      return
    }

    let latest = 0
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      // Akun bisa berganti sebelum pemeriksaan selesai; jawaban lama diabaikan
      const turn = ++latest
      const isCurrent = () => turn === latest
      setLoading(true)
      setUser(null)
      setFirebaseUser(null)
      setChinaAccess(false)
      setSessionError("")

      if (firebaseUser) {
        try {
          // Check if Firestore is available
          if (!db) {
            throw new Error("Firestore database not available")
          }

          await startSession(firebaseUser)
          if (!isCurrent()) return

          // Check if user exists in Firestore
          const userDoc = await readProfile(firebaseUser.uid)
          if (!isCurrent()) return

          let profile: User
          if (userDoc.exists()) {
            profile = { ...(userDoc.data() as Omit<User, "id">), id: firebaseUser.uid }
          } else {
            // New user, create default profile
            profile = {
              id: firebaseUser.uid,
              email: firebaseUser.email || "",
              name: (firebaseUser.displayName || "User").slice(0, 200),
              role: "user", // Default role
              createdAt: new Date(),
            }
            await setDoc(doc(db, "users", firebaseUser.uid), profile)
          }

          // Workspace Cina: super admin langsung lolos, selain itu cek allowlist email.
          const china = profile.role === "admin" || (await getCinaAccess(firebaseUser.email || ""))
          if (!isCurrent()) return

          setChinaAccess(china)
          setFirebaseUser(firebaseUser)
          setUser(profile)

          const lastActiveAt = userDoc.data()?.lastActiveAt?.toDate?.() ?? null
          if (isUsageDue(lastActiveAt, new Date())) trackUsage(firebaseUser.uid)
        } catch (error) {
          console.error("Error handling user auth state:", error)
          if (!isCurrent()) return
          setSessionError("Could not load your account. Check your connection and try again.")
        }
      } else {
        try {
          await fetch("/api/auth/session", { method: "DELETE" })
        } catch (error) {
          console.error("Error clearing auth session:", error)
        }
        if (!isCurrent()) return
      }
      setLoading(false)
    })

    return () => {
      latest++
      unsubscribe()
    }
  }, [startSession])

  const renewSession = useCallback(async () => {
    if (Date.now() - sessionStartedAt.current < 60_000) return "active"
    return auth?.currentUser && (await startSession(auth.currentUser)) ? "renewed" : "failed"
  }, [startSession])

  const loginWithGoogle = async () => {
    if (!auth) {
      throw new Error("Firebase Auth not initialized")
    }

    try {
      console.log("🚀 Starting Google login...")
      console.log("🔐 Auth object:", auth)
      console.log("🔐 Current user:", auth.currentUser)
      
      const provider = new GoogleAuthProvider()
      
      // Add scopes if needed
      provider.addScope('email')
      provider.addScope('profile')
      
      console.log("🔐 Google provider created:", provider)
      
      const result = await signInWithPopup(auth, provider)
      
      console.log("✅ Google login successful!")
      console.log("👤 User:", result.user)
      console.log("📧 Email:", result.user.email)
      console.log("🆔 UID:", result.user.uid)
      
      // User will be handled by onAuthStateChanged
    } catch (error: any) {
      console.error("❌ Google login error:", error)
      console.error("❌ Error code:", error.code)
      console.error("❌ Error message:", error.message)
      
      // Handle specific Firebase Auth errors
      if (error.code === 'auth/popup-closed-by-user') {
        throw new Error("Login was cancelled. Try again.")
      } else if (error.code === 'auth/popup-blocked') {
        throw new Error("The browser blocked the popup. Allow popups for this site.")
      } else if (error.code === 'auth/unauthorized-domain') {
        throw new Error("This domain is not allowed. Contact the administrator.")
      } else if (error.code === 'auth/network-request-failed') {
        throw new Error("Network connection failed. Check your internet connection.")
      } else if (error.code === 'auth/operation-not-allowed') {
        throw new Error("Google login is not allowed. Contact the administrator.")
      } else {
        throw new Error(`Google login failed: ${error.message}`)
      }
    }
  }

  const logout = async () => {
    if (auth) {
      await signOut(auth)
    }
    try {
      await fetch("/api/auth/session", { method: "DELETE" })
    } catch (error) {
      console.error("Error clearing auth session:", error)
    }
    setUser(null)
    setFirebaseUser(null)
    setChinaAccess(false)
  }

  const value = {
    user,
    firebaseUser,
    loading,
    sessionError,
    chinaAccess,
    loginWithGoogle,
    logout,
    renewSession,
    isConfigured: !!isFirebaseConfigured,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider")
  }
  return context
}