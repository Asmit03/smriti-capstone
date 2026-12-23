const MAX_SIDE = 1000
const MAX_BASE64 = 500_000 // about 370 KB; the server refuses photos over 400 KB

// Turns any picture the browser can open into a small JPEG (base64, without the data: prefix).
// Redrawing it also drops hidden details such as where the photo was taken.
export async function shrinkPhoto(file) {
  let image
  try {
    image = await createImageBitmap(file)
  } catch {
    throw new Error('This file could not be opened as a photo. Please try a JPG or PNG.')
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(image.width, image.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(image.width * scale))
  canvas.height = Math.max(1, Math.round(image.height * scale))
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#fff' // JPEG has no transparency
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
  image.close()
  for (const quality of [0.85, 0.7, 0.5, 0.3]) {
    const base64 = canvas.toDataURL('image/jpeg', quality).split(',')[1]
    if (base64.length <= MAX_BASE64) return base64
  }
  throw new Error('This photo is too detailed to save. Please try another one.')
}
