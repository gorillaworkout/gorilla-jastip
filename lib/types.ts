export type ExpenseCategory =
  | "Pesawat"
  | "Hotel"
  | "Transport"
  | "Makan"
  | "Jajan"
  | "Belanja"
  | "Wisata"
  | "Lainnya"

export interface User {
  id: string
  email: string
  name: string
  role: "user" | "admin"
  createdAt: Date
}

// Interface untuk Jastiper yang verified
export interface Jastiper {
  id: string
  name: string
  imageUrl: string
  facebookLink: string
  instagramLink: string
  phoneNumber: string
  isVerified: boolean
  description?: string
  rating?: number
  totalOrders?: number
  completedOrders?: number // Jumlah order yang sudah selesai
  verifiedByFacebookLink?: string // Link Facebook customer yang memverifikasi
  createdAt: Date
  updatedAt: Date
}

export interface CreateJastiperData {
  name: string
  imageUrl: string
  facebookLink: string
  instagramLink: string
  phoneNumber: string
  description?: string
  completedOrders?: number
  verifiedByFacebookLink?: string
}

export interface UpdateJastiperData {
  name?: string
  imageUrl?: string
  facebookLink?: string
  instagramLink?: string
  phoneNumber?: string
  description?: string
  isVerified?: boolean
  rating?: number
  totalOrders?: number
  completedOrders?: number
  verifiedByFacebookLink?: string
}
