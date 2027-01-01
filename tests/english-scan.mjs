import { readFile } from "node:fs/promises"
import ts from "typescript"

const root = new URL("../", import.meta.url)
export const read = (path) => readFile(new URL(path, root), "utf8")

const INDONESIAN = /\b(ada|akan|akses|aktif|aktifkan|akun|alamat|aman|anda|anggaran|anggota|antara|apakah|arah|arus|asal|atau|atur|bagaimana|bagian|barang|baris|baru|batal|batalkan|bawaan|bayar|beli|belajar|belanja|belum|beranda|berangkat|berapa|berat|berdasarkan|berhasil|berikutnya|berlaku|bermasalah|bersih|berutang|betulkan|biaya|biru|bisa|boleh|boneka|buat|buka|bulan|bulanan|butuh|cari|catat|catatan|cepat|coba|contoh|cth|cocok|daftar|dan|dari|dengan|desember|deskripsi|detik|dibayar|dicatat|dihapus|dikirim|dilewati|dimuat|disimpan|ditolak|dompet|draf|dua|durasi|ekspor|estimasi|foto|gabung|gagal|ganti|grup|habis|halaman|halo|hanya|hapus|harga|hari|harus|hitung|hubungi|impor|ingin|isi|izin|izinkan|jadi|jadwal|jajan|jasa|jatuh|jenis|jepang|jual|judul|jumlah|kalau|kami|kamu|kategori|ke|keberangkatan|kebijakan|kelola|keluar|kembali|keuntungan|kirim|koneksi|konfirmasi|kontak|kosong|kosongkan|kurang|kurs|lagi|lain|lainnya|lalu|lama|layanan|lebih|lewat|lewati|lihat|lunas|maaf|makan|masih|masuk|masukkan|melebihi|membaca|memuat|memverifikasi|mengalihkan|mengalir|menghapus|menghitung|menit|menyimpan|merah|minta|mohon|mulai|nama|nomor|nonaktifkan|nominal|ongkir|opsional|orang|panduan|pecahan|pelanggan|pembayaran|pemasukan|pemesan|pencarian|pendapatan|pengaturan|pengeluaran|penjualan|periksa|periode|perlu|perubahan|persentase|pesanan|pilih|pinjaman|produk|pulang|rata|rencana|resi|ringkasan|riwayat|rugi|rute|rutin|saldo|sampai|saya|sebelumnya|sejak|sekarang|selesai|semua|sepatu|sesuaikan|setiap|setor|setoran|siap|siapa|silakan|simpan|sisa|spesifikasi|sudah|sukses|syarat|tabungan|tagihan|tambah|tambahan|tambahkan|tampilan|tampilkan|tandai|tanggal|tanpa|tanya|tarif|temukan|terapkan|terbaru|tercapai|terkumpul|terlalu|tersedia|terverifikasi|tidak|titip|titipan|toko|transaksi|tunai|tutup|ubah|uang|uangnya|untuk|untung|urungkan|utang|verifikasi|wajib|warna|yang)\b/i

// Nilai yang tersimpan di database atau dipakai mesin pencari, bukan teks layar
const STORED_VALUES = new Set([
  "Makan", "Jajan", "Belanja", "Wisata", "Lainnya", "Tagihan", "Tabungan", "Pendapatan", "Kas Latihan", "Semua", "Tanpa dompet", "Tunai",
  "makan", "jajan", "utang", "menunggu_pembayaran", "dibayar", "dibeli", "dikirim_cina", "diterima_id", "sortir_repack", "dikirim_kurir", "selesai", "bermasalah",
  "jasa titip", "jastip jepang", "titip barang jepang", "indonesia jepang",
])
const ID_ATTRIBUTES = new Set(["id", "htmlFor", "aria-labelledby", "className", "key"])
const isRoute = (text) => /^\/[a-z-]+(\/[a-z:*-]*)*$/.test(text)

export const untranslated = async (path) => {
  const file = ts.createSourceFile(path, await read(path), ts.ScriptTarget.Latest, true, path.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
  const found = []
  const visit = (node) => {
    if (ts.isImportDeclaration(node) || ts.isTypeNode(node)) return
    if (ts.isJsxAttribute(node) && ID_ATTRIBUTES.has(node.name.getText())) return
    let text
    if (ts.isJsxText(node)) text = node.text
    else if (ts.isStringLiteralLike(node)) {
      const isSentence = node.text.endsWith(".")
      const isKeyword = /uangkuh/.test(path) && (ts.isArrayLiteralExpression(node.parent) || (ts.isCallExpression(node.parent) && node.parent.expression.getText() === "text.includes"))
      if (!STORED_VALUES.has(node.text) && !isRoute(node.text) && !(isKeyword && !isSentence)) text = decodeURIComponent(node.text.replace(/%(?![0-9A-F]{2})/gi, "%25"))
    } else if (ts.isTemplateExpression(node)) {
      text = [node.head.text, ...node.templateSpans.map((s) => s.literal.text)].join(" ")
      if (/^(rutin|anggaran)-/.test(text) || isRoute(text.trim()) || text.startsWith("/cina/")) text = ""
    }
    if (text && INDONESIAN.test(text)) found.push(`${path}:${file.getLineAndCharacterOfPosition(node.getStart()).line + 1} ${text.replace(/\s+/g, " ").trim()}`)
    ts.forEachChild(node, visit)
  }
  visit(file)
  return found
}
