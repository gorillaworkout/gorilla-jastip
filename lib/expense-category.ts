import type { ExpenseCategory } from "@/lib/types"

// Kunci tersimpan di Firestore, jadi tidak boleh diganti; hanya labelnya yang tampil
const LABELS: Record<ExpenseCategory, string> = {
  Pesawat: "Flight",
  Hotel: "Hotel",
  Transport: "Transport",
  Makan: "Food",
  Jajan: "Snacks",
  Belanja: "Shopping",
  Wisata: "Sightseeing",
  Lainnya: "Other",
}

export const EXPENSE_CATEGORIES = Object.keys(LABELS) as ExpenseCategory[]

export function expenseCategoryLabel(category: string): string {
  return LABELS[category as ExpenseCategory] ?? category
}
