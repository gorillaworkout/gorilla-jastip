import test from "node:test"
import assert from "node:assert/strict"
import { readFile, readdir } from "node:fs/promises"
import ts from "typescript"

const root = new URL("../", import.meta.url)
const read = (path) => readFile(new URL(path, root), "utf8")

const loadShared = async () => {
  const { outputText } = ts.transpileModule(await read("components/uangkuh/shared.ts"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } })
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`)
}

const INDONESIAN = /\b(ada|anggaran|antara|arus|asal|atau|atur|bagian|baris|bawaan|bayar|belum|berhasil|berikutnya|berlaku|berutang|betulkan|biru|bisa|boleh|bulan|bulanan|cari|catat|catatan|contoh|coba|dan|dari|dengan|dicatat|dihapus|dibayar|dilewati|dimuat|disimpan|dompet|draf|ekspor|foto|gagal|grup|habis|halaman|hanya|hapus|hari|harus|impor|ingin|isi|jadi|jatuh|jenis|kalau|kamu|kategori|keluar|kembali|ke|kosong|kosongkan|kurang|lagi|lain|lainnya|lalu|lama|lebih|lewat|lewati|login|lunas|makan|masuk|masih|melebihi|membaca|menghitung|mengalir|menyimpan|merah|mulai|nama|nominal|orang|pecahan|pelanggan|pembayaran|pengeluaran|pendapatan|pemasukan|periksa|perlu|perubahan|pilih|pinjaman|rencana|riwayat|rugi|rutin|saldo|sampai|saya|sebelumnya|sejak|selesai|semua|sesuaikan|setiap|setor|setoran|siapa|simpan|sisa|sudah|tabungan|tagihan|tambah|tampilan|tampilkan|tanggal|tanpa|tercapai|terkumpul|terlalu|tidak|toko|transaksi|tunai|tutup|ubah|uang|uangnya|untuk|untung|urungkan|utang|yang)\b/i

// Nilai yang tersimpan di database; di layar ditampilkan lewat categoryLabel dan walletLabel
const STORED_VALUES = new Set(["Makan", "Tagihan", "Tabungan", "Pendapatan", "Lainnya", "Kas Latihan", "Semua", "Tanpa dompet", "Tunai", "Belanja"])
const ID_ATTRIBUTES = new Set(["id", "htmlFor", "aria-labelledby", "className"])

const untranslated = async (path) => {
  const file = ts.createSourceFile(path, await read(path), ts.ScriptTarget.Latest, true, path.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
  const found = []
  const visit = (node) => {
    if (ts.isImportDeclaration(node)) return
    if (ts.isJsxAttribute(node) && ID_ATTRIBUTES.has(node.name.getText())) return
    let text
    if (ts.isJsxText(node)) text = node.text
    else if (ts.isStringLiteralLike(node)) {
      const isSentence = node.text.endsWith(".")
      const isKeyword = ts.isArrayLiteralExpression(node.parent) || (ts.isCallExpression(node.parent) && node.parent.expression.getText() === "text.includes")
      if (!STORED_VALUES.has(node.text) && !(isKeyword && !isSentence)) text = node.text
    } else if (ts.isTemplateExpression(node)) {
      text = [node.head.text, ...node.templateSpans.map((s) => s.literal.text)].join(" ")
      if (text.startsWith("rutin-") || text.startsWith("anggaran-")) text = ""
    }
    if (text && INDONESIAN.test(text)) found.push(`${path}:${file.getLineAndCharacterOfPosition(node.getStart()).line + 1} ${text.replace(/\s+/g, " ").trim()}`)
    ts.forEachChild(node, visit)
  }
  visit(file)
  return found
}

test("every Uangkuh screen is written in English", async () => {
  const components = (await readdir(new URL("components/uangkuh/", root))).filter((name) => name.endsWith(".tsx"))
  const found = (await Promise.all(["app/uangkuh/page.tsx", ...components.map((name) => `components/uangkuh/${name}`)].map(untranslated))).flat()
  assert.deepEqual(found, [])
})

test("AI import messages shown to the user are in English", async () => {
  const instructionsForAi = /Ekstrak semua transaksi|Baca seluruh text|PDF ini scan/
  const found = (await untranslated("app/api/uangkuh/extract/route.ts")).filter((line) => !instructionsForAi.test(line))
  assert.deepEqual(found, [])
})

test("dates and months are shown in English", async () => {
  const { formatDate, formatMonth } = await loadShared()
  assert.equal(formatDate("2026-10-05"), "5 October")
  assert.equal(formatMonth("2026-12"), "December 2026")
})

test("built-in categories get an English label and custom ones keep their name", async () => {
  const { categoryLabel } = await loadShared()
  assert.equal(categoryLabel("Makan"), "Food")
  assert.equal(categoryLabel("Lainnya"), "Other")
  assert.equal(categoryLabel("Kas Latihan"), "Kas Latihan")
})

test("counts use the singular only for one", async () => {
  const { plural } = await loadShared()
  assert.equal(plural(1, "transaction"), "1 transaction")
  assert.equal(plural(3, "transaction"), "3 transactions")
  assert.equal(plural(0, "transaction"), "0 transactions")
})

test("the cash wallet gets an English label and other wallets keep their name", async () => {
  const { walletName } = await loadShared()
  assert.equal(walletName("Tunai"), "Cash")
  assert.equal(walletName("BCA"), "BCA")
})

test("typed categories match the stored name in either language", async () => {
  const { findCategory } = await loadShared()
  const known = ["Makan", "Tagihan", "Kas Latihan"]
  assert.equal(findCategory("food", known), "Makan")
  assert.equal(findCategory("MAKAN", known), "Makan")
  assert.equal(findCategory("kas latihan", known), "Kas Latihan")
  assert.equal(findCategory("Rent", known), undefined)
})

test("typed wallets match the stored name in either language", async () => {
  const { findWallet } = await loadShared()
  assert.equal(findWallet("cash"), "Tunai")
  assert.equal(findWallet("Tunai"), "Tunai")
  assert.equal(findWallet("OVO"), "OVO")
  assert.equal(findWallet(""), "")
})
