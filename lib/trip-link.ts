// Satu halaman untuk semua trip, supaya trip yang belum pernah dibuka pun bisa dibuka saat offline
export const tripLink = (id: string, view?: "shopping" | "link") => `/trips/view?id=${encodeURIComponent(id)}${view ? `&view=${view}` : ""}`
