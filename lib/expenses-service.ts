import { db, auth } from "./firebase"
import { addDoc, updateDoc, deleteDoc, getDoc, getDocs, query, where, serverTimestamp } from "firebase/firestore"
import { workspaceCollection, workspaceDoc } from "./workspace"
import type { Expense, CreateExpenseData, UpdateExpenseData } from "./types"

const EXPENSES_COLLECTION = "expenses"

function parsePositiveNumber(value: unknown, label: string) {
  const num = typeof value === "number" ? value : Number.parseFloat(String(value))
  if (!Number.isFinite(num) || num <= 0) throw new Error(`${label} must be a number greater than 0.`)
  return num
}

export class ExpensesService {
  private static checkAuth() {
    if (!auth?.currentUser) {
      throw new Error("You are not logged in. Log in first.")
    }
    return auth.currentUser
  }

  private static async checkExists(id: string) {
    const snap = await getDoc(workspaceDoc(EXPENSES_COLLECTION, id))
    if (!snap.exists()) throw new Error("Expense not found.")
  }


  static async addExpense(data: CreateExpenseData): Promise<string> {
    const currentUser = this.checkAuth()
    if (!db) throw new Error("Firestore database not initialized")
    if (!data.periodId) throw new Error("Period is required.")
    if (!data.itemName?.trim()) throw new Error("Item name is required.")
    if (!data.category?.trim()) throw new Error("Category is required.")

    const expensePrice = parsePositiveNumber(data.expensePrice, "Expense amount")
    const exchangeRate = parsePositiveNumber(data.exchangeRate, "Exchange rate")
    const totalInIDR = expensePrice * exchangeRate

    const payload = {
      periodId: data.periodId,
      date: new Date(data.date),
      itemName: data.itemName,
      expensePrice,
      exchangeRate,
      totalInIDR,
      category: data.category,
      notes: data.notes || "",
      createdBy: currentUser.uid,
      createdByName: currentUser.displayName || "",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }

    const ref = await addDoc(workspaceCollection(EXPENSES_COLLECTION), payload)
    return ref.id
  }

  static async updateExpense(id: string, data: UpdateExpenseData): Promise<void> {
    this.checkAuth()

    const expenseRef = workspaceDoc(EXPENSES_COLLECTION, id)
    const existing = await getDoc(expenseRef)
    if (!existing.exists()) throw new Error("Expense not found.")
    const updateData: any = { updatedAt: serverTimestamp() }
    if (data.date !== undefined) updateData.date = new Date(data.date)
    if (data.itemName !== undefined) {
      if (!data.itemName.trim()) throw new Error("Item name is required.")
      updateData.itemName = data.itemName
    }
    if (data.expensePrice !== undefined) updateData.expensePrice = parsePositiveNumber(data.expensePrice, "Expense amount")
    if (data.exchangeRate !== undefined) updateData.exchangeRate = parsePositiveNumber(data.exchangeRate, "Exchange rate")
    if (data.category !== undefined) {
      if (!data.category.trim()) throw new Error("Category is required.")
      updateData.category = data.category
    }
    if (data.notes !== undefined) updateData.notes = data.notes

    if (data.expensePrice !== undefined || data.exchangeRate !== undefined) {
      const price = updateData.expensePrice ?? existing.data().expensePrice
      const rate = updateData.exchangeRate ?? existing.data().exchangeRate
      updateData.totalInIDR = price * rate
    }

    await updateDoc(expenseRef, updateData)
  }

  static async deleteExpense(id: string): Promise<void> {
    this.checkAuth()
    await this.checkExists(id)
    await deleteDoc(workspaceDoc(EXPENSES_COLLECTION, id))
  }

  static async getExpensesByPeriod(periodId: string): Promise<Expense[]> {
    if (!db) throw new Error("Firestore database not initialized")

    // Hindari kebutuhan composite index: gunakan filter equality saja lalu sort di client
    const q = query(workspaceCollection(EXPENSES_COLLECTION), where("periodId", "==", periodId))
    const snapshot = await getDocs(q)
    const items: Expense[] = []
    snapshot.forEach((docSnap) => {
      const data = docSnap.data() as any
      items.push({
        id: docSnap.id,
        periodId: data.periodId,
        date: data.date?.toDate() || new Date(),
        itemName: data.itemName,
        expensePrice: data.expensePrice,
        exchangeRate: data.exchangeRate,
        totalInIDR: data.totalInIDR ?? (data.expensePrice * data.exchangeRate),
        category: data.category,
        notes: data.notes || "",
        createdBy: data.createdBy,
        createdByName: data.createdByName || "",
        createdAt: data.createdAt?.toDate() || new Date(),
        updatedAt: data.updatedAt?.toDate() || new Date(),
      })
    })
    // Urutkan di client berdasarkan tanggal terbaru
    items.sort((a, b) => b.date.getTime() - a.date.getTime())
    return items
  }

  static async getTotalExpensesByPeriod(periodId: string): Promise<number> {
    const items = await this.getExpensesByPeriod(periodId)
    return items.reduce((sum, e) => sum + e.totalInIDR, 0)
  }
}
