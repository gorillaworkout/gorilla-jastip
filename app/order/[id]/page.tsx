import type { Metadata } from "next"
import { OrderPage } from "@/components/order/order-page"

// Tautan pesanan dibagikan oleh penjual, bukan untuk ditemukan lewat pencarian
export const metadata: Metadata = { title: "Send an order", robots: { index: false, follow: false } }

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <OrderPage formId={(await params).id} />
}
