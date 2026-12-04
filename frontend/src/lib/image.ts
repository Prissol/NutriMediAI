function jpegFromSource(source: CanvasImageSource, width: number, height: number, maxEdge: number, quality: number) {
  const edge = Math.max(width, height)
  if (!edge) throw new Error('empty')
  const scale = Math.min(1, maxEdge / edge)
  const w = Math.max(1, Math.round(width * scale))
  const h = Math.max(1, Math.round(height * scale))
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('canvas')
  ctx.drawImage(source, 0, 0, w, h)
  return canvas.toDataURL('image/jpeg', quality)
}

function loadImage(url: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('decode'))
    img.src = url
  })
}

/** Convert a data URL to a JPEG Blob for multipart upload. */
export function dataUrlToJpegBlob(dataUrl: string): Blob {
  const [header, b64] = dataUrl.split(',')
  if (!b64) throw new Error('invalid image data')
  const mime = header.match(/:(.*?);/)?.[1] || 'image/jpeg'
  const binary = atob(b64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i)
  return new Blob([bytes], { type: mime.startsWith('image/') ? mime : 'image/jpeg' })
}

/** Snapshot gallery File before the input is cleared (Samsung can invalidate the original). */
export async function cloneGalleryBlob(file: Blob): Promise<Blob> {
  const type = file.type && file.type.startsWith('image/') ? file.type : 'image/jpeg'
  try {
    const buffer = await file.arrayBuffer()
    return new Blob([buffer], { type })
  } catch {
    return file.slice(0, file.size, type)
  }
}

/**
 * Phone galleries often return large HEIC/WEBP/PNG files.
 * Always shrink to a JPEG data URL so analysis + storage stay reliable.
 */
export async function shrinkPhoto(file: Blob, maxEdge = 720, quality = 0.72): Promise<string> {
  const attempts: Array<() => Promise<string>> = [
    async () => {
      const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' } as ImageBitmapOptions)
      try {
        return jpegFromSource(bitmap, bitmap.width, bitmap.height, maxEdge, quality)
      } finally {
        bitmap.close()
      }
    },
    async () => {
      // Some Android builds reject the orientation option
      const bitmap = await createImageBitmap(file)
      try {
        return jpegFromSource(bitmap, bitmap.width, bitmap.height, maxEdge, quality)
      } finally {
        bitmap.close()
      }
    },
    async () => {
      const url = URL.createObjectURL(file)
      try {
        const img = await loadImage(url)
        if (!img.naturalWidth || !img.naturalHeight) throw new Error('empty')
        return jpegFromSource(img, img.naturalWidth, img.naturalHeight, maxEdge, quality)
      } finally {
        URL.revokeObjectURL(url)
      }
    },
    async () => {
      const readerDataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(String(reader.result || ''))
        reader.onerror = () => reject(new Error('read'))
        reader.readAsDataURL(file)
      })
      if (!readerDataUrl.startsWith('data:')) throw new Error('unsupported')
      const img = await loadImage(readerDataUrl)
      if (!img.naturalWidth || !img.naturalHeight) throw new Error('empty')
      return jpegFromSource(img, img.naturalWidth, img.naturalHeight, maxEdge, quality)
    },
  ]

  let lastError: unknown
  for (const attempt of attempts) {
    try {
      return await attempt()
    } catch (err) {
      lastError = err
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Could not decode gallery photo')
}
