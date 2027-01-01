import { collection, getDocsFromServer, writeBatch } from "firebase/firestore"
import { db } from "./firebase"
import { workspaceCollection, workspaceDoc, type WorkspaceCollection } from "./workspace"

const BATCH_SIZE = 400

// Periode disalin terakhir dalam satu batch: selama belum ada, penyalinan
// dianggap belum selesai dan boleh diulang.
const ORDER: WorkspaceCollection[] = ["periodItems", "expenses", "incomes", "periods"]

export type MoveResult = Record<WorkspaceCollection, { old: number; copied: number; skipped: number }>

export function missingIds(oldIds: string[], newIds: string[]): string[] {
  const existing = new Set(newIds)
  return oldIds.filter((id) => !existing.has(id))
}

async function loadBoth(name: WorkspaceCollection) {
  if (!db) throw new Error("Firestore database not initialized")
  const [before, after] = await Promise.all([
    getDocsFromServer(collection(db, name)),
    getDocsFromServer(workspaceCollection(name)),
  ])
  return { before: before.docs, afterIds: after.docs.map((d) => d.id) }
}

export async function hasDataToMove(): Promise<boolean> {
  const { before, afterIds } = await loadBoth("periods")
  return before.length > 0 && missingIds(before.map((d) => d.id), afterIds).length === before.length
}

export async function moveOldData(): Promise<MoveResult> {
  const result = {} as MoveResult
  for (const name of ORDER) {
    const { before, afterIds } = await loadBoth(name)
    const missing = new Set(missingIds(before.map((d) => d.id), afterIds))
    const toCopy = before.filter((d) => missing.has(d.id))
    for (let i = 0; i < toCopy.length; i += BATCH_SIZE) {
      const batch = writeBatch(db!)
      for (const item of toCopy.slice(i, i + BATCH_SIZE)) batch.set(workspaceDoc(name, item.id), item.data())
      await batch.commit()
    }
    result[name] = { old: before.length, copied: toCopy.length, skipped: before.length - toCopy.length }
  }
  return result
}
