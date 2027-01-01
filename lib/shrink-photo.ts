const MAX_SIDE = 640
const MAX_LENGTH = 300_000

// Foto kecil cukup untuk mencocokkan barang di toko, dan muat di dokumen Firestore
export async function shrinkPhoto(file: File): Promise<string> {
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    const scale = Math.min(1, MAX_SIDE / Math.max(image.naturalWidth, image.naturalHeight))
    const canvas = document.createElement("canvas")
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
    const context = canvas.getContext("2d")
    if (!context) throw new Error("No canvas")
    context.fillStyle = "#fff"
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    for (const quality of [0.72, 0.5, 0.3]) {
      const data = canvas.toDataURL("image/jpeg", quality)
      if (data.length <= MAX_LENGTH) return data
    }
    throw new Error("Photo too large")
  } finally {
    URL.revokeObjectURL(url)
  }
}
