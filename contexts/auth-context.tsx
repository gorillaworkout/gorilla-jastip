"use client"

import type React from "react"
import { createContext, useContext, useEffect, useState } from "react"
import { 
  type User as FirebaseUser, 
  signInWithPopup, 
  GoogleAuthProvider, 
  signOut, 
  onAuthStateChanged 
} from "firebase/auth"
import { doc, getDoc, setDoc } from "firebase/firestore"
import { auth, db, isFirebaseConfigured } from "@/lib/firebase"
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
  isConfigured: boolean
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null)
  const [loading, setLoading] = useState(true)
  const [sessionError, setSessionError] = useState("")
  const [chinaAccess, setChinaAccess] = useState(false)
  const [mounted, setMounted] = useState(false)

  // Ensure component is mounted on client
  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (!mounted) return
    
    if (!isFirebaseConfigured || !auth) {
      setLoading(false)
      return
    }

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        try {
          // Check if Firestore is available
          if (!db) {
            throw new Error("Firestore database not available")
          }

          const token = await firebaseUser.getIdToken()
          const sessionResponse = await fetch("/api/auth/session", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ token }),
          })
          
          // Check if user exists in Firestore
          const userDoc = await getDoc(doc(db, "users", firebaseUser.uid))
          
          if (userDoc.exists()) {
            // User exists, get their data
            const userData = userDoc.data() as Omit<User, "id">
            // Admin UI is unusable without a server session (middleware would loop to /login).
            if (userData.role === "admin" && !sessionResponse.ok) {
              setSessionError("The server could not create the admin session. Log in again or contact the administrator.")
              setUser({ id: firebaseUser.uid, ...userData, role: "user" })
              setChinaAccess(await getCinaAccess(firebaseUser.email || ""))
            } else {
              setSessionError("")
              setUser({ id: firebaseUser.uid, ...userData })
              // Workspace Cina: super admin langsung lolos, selain itu cek allowlist email.
              setChinaAccess(
                userData.role === "admin" ||
                  (await getCinaAccess(firebaseUser.email || "")),
              )
            }
          } else {
            // New user, create default profile
            const defaultUser: User = {
              id: firebaseUser.uid,
              email: firebaseUser.email || "",
              name: firebaseUser.displayName || "User",
              role: "user", // Default role
              createdAt: new Date(),
            }
            
            // Save to Firestore
            await setDoc(doc(db, "users", firebaseUser.uid), defaultUser)
            setUser(defaultUser)
            setChinaAccess(await getCinaAccess(firebaseUser.email || ""))
          }
          
          setFirebaseUser(firebaseUser)
        } catch (error) {
          console.error("Error handling user auth state:", error)
        }
      } else {
        try {
          await fetch("/api/auth/session", { method: "DELETE" })
        } catch (error) {
          console.error("Error clearing auth session:", error)
        }
        setUser(null)
        setFirebaseUser(null)
        setChinaAccess(false)
      }
      setLoading(false)
    })

    return () => unsubscribe()
  }, [mounted])

  // Don't render children until mounted to prevent hydration mismatch
  if (!mounted) {
    return null
  }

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