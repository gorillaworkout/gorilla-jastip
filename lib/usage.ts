import { collection, doc, getCountFromServer, getDocsFromServer, serverTimestamp, updateDoc } from "firebase/firestore"
import type { Role } from "./app-routes"
import { db } from "./firebase"
import { workspaceCollection } from "./workspace"

const HOUR = 60 * 60 * 1000
const THIRTY_DAYS = 30 * 24 * HOUR

export interface SiteUser {
  id: string
  name: string
  email: string
  role: Role
  joinedAt: Date | null
  lastActiveAt: Date | null
  tripCount: number
  productCount: number
}

export function isUsageDue(lastActiveAt: Date | null, now: Date): boolean {
  return !lastActiveAt || now.getTime() - lastActiveAt.getTime() > HOUR
}

export async function recordUsage(uid: string): Promise<void> {
  if (!db) return
  const [periods, products] = await Promise.all([
    getCountFromServer(workspaceCollection("periods")),
    getCountFromServer(workspaceCollection("periodItems")),
  ])
  await updateDoc(doc(db, "users", uid), {
    lastActiveAt: serverTimestamp(),
    tripCount: periods.data().count,
    productCount: products.data().count,
  })
}

// Tidak ditunggu: gagal mencatat jumlah tidak boleh mengganggu pekerjaan pengguna
export function trackUsage(uid: string): void {
  void recordUsage(uid).catch((error) => console.error("Could not record usage:", error))
}

export async function listUsers(): Promise<SiteUser[]> {
  if (!db) throw new Error("Firestore database not initialized")
  const snapshot = await getDocsFromServer(collection(db, "users"))
  return snapshot.docs
    .map((item): SiteUser => {
      const data = item.data()
      return {
        id: item.id,
        name: typeof data.name === "string" ? data.name : "",
        email: data.email ?? "",
        role: data.role === "admin" ? "admin" : "user",
        joinedAt: data.createdAt?.toDate?.() ?? null,
        lastActiveAt: data.lastActiveAt?.toDate?.() ?? null,
        tripCount: data.tripCount ?? 0,
        productCount: data.productCount ?? 0,
      }
    })
    .sort((a, b) => (b.lastActiveAt?.getTime() ?? 0) - (a.lastActiveAt?.getTime() ?? 0))
}

export function summarizeUsers(users: Pick<SiteUser, "lastActiveAt" | "tripCount">[], now: Date) {
  return {
    total: users.length,
    activeLast30Days: users.filter((user) => user.lastActiveAt && now.getTime() - user.lastActiveAt.getTime() <= THIRTY_DAYS).length,
    withTrips: users.filter((user) => user.tripCount > 0).length,
  }
}
