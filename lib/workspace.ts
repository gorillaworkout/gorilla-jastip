import { collection, doc, type CollectionReference, type DocumentReference } from "firebase/firestore"
import { auth, db } from "./firebase"

export type WorkspaceCollection = "periods" | "periodItems" | "expenses" | "incomes" | "payments" | "customers" | "itemPhotos" | "settings"

// Satu-satunya tempat yang menyusun alamat data jastip, supaya tidak ada
// halaman yang bisa keliru membuka data akun lain.
export function workspaceCollection(name: WorkspaceCollection): CollectionReference {
  const uid = auth?.currentUser?.uid
  if (!uid) throw new Error("You are not logged in. Log in first.")
  if (!db) throw new Error("Firestore database not initialized")
  return collection(db, "workspaces", uid, name)
}

export function workspaceDoc(name: WorkspaceCollection, id: string): DocumentReference {
  return doc(workspaceCollection(name), id)
}
