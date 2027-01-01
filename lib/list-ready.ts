// Cache kosong belum berarti datanya kosong, jadi tunggu server sebentar. Kalau sinyal ada
// tetapi internetnya mati, daftar lain tidak boleh menahan trip yang sudah tersimpan.
export function listIsReady(name: string, snapshot: { fromCache: boolean; empty: boolean }, { online, waited }: { online: boolean; waited: boolean }): boolean {
  if (!snapshot.fromCache || !snapshot.empty || !online) return true
  return waited && name !== "trips"
}
