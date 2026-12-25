/* Pictures are made smaller before they are uploaded, since visitors download them exactly as they are stored. */

/** The longest side in pixels. A post shows pictures up to 704 wide, which sharp screens draw with twice as many. */
export const LONGEST = 1920
/** Bytes up to which a picture that already fits is left alone. */
const LIGHT = 300_000
const QUALITY = 0.85

export const fitted = (width: number, height: number) => {
  const k = Math.min(1, LONGEST / Math.max(width, height))
  return { width: Math.max(1, Math.round(width * k)), height: Math.max(1, Math.round(height * k)) }
}

/** Whether a picture moves, from its first few kilobytes. Drawing it again would keep only one frame. */
export const isAnimated = (bytes: Uint8Array) => {
  const text = String.fromCharCode(...bytes.subarray(0, 4096))
  return (text.startsWith('RIFF') && text.includes('ANIM')) || (text.startsWith('\x89PNG') && text.includes('acTL')) || text.slice(4, 12) === 'ftypavis'
}

/** The picture as it should be stored: smaller, or the same file where that gains nothing. */
export const shrink = async (file: Blob, mime: string): Promise<{ file: Blob; mime: string }> => {
  const same = { file, mime }
  try {
    if (isAnimated(new Uint8Array(await file.slice(0, 4096).arrayBuffer()))) return same
    // Upright, whichever way the camera was held
    const bitmap = await createImageBitmap(file)
    const { width, height } = fitted(bitmap.width, bitmap.height)
    if (width === bitmap.width && file.size <= LIGHT) {
      bitmap.close()
      return same
    }
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')!
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(bitmap, 0, 0, width, height)
    bitmap.close()
    const save = (type: string) => new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, QUALITY))
    let small = await save('image/webp')
    // Some browsers can't make WebP, and hand over a large PNG instead
    if (small?.type !== 'image/webp') small = mime === 'image/jpeg' ? await save(mime) : small
    return small && small.size < file.size * 0.9 ? { file: small, mime: small.type } : same
  } catch (error) {
    console.warn('Could not make the picture smaller', error)
    return same
  }
}
