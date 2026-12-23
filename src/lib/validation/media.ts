export type MediaKind = 'image' | 'audio' | 'video'

const MB = 1024 * 1024
/** Must match the storage buckets in supabase/migrations, which are what enforce this. */
export const limits: Record<MediaKind, { bytes: number; types: readonly string[]; label: string }> = {
  image: { bytes: 10 * MB, types: ['image/jpeg', 'image/png', 'image/webp', 'image/avif'], label: 'JPG, PNG, WebP or AVIF, up to 10 MB' },
  audio: { bytes: 30 * MB, types: ['audio/mpeg', 'audio/wav', 'audio/ogg', 'audio/mp4'], label: 'MP3, WAV, OGG or M4A, up to 30 MB' },
  video: { bytes: 50 * MB, types: ['video/mp4', 'video/webm'], label: 'MP4 or WebM, up to 50 MB' },
}
export const kinds = Object.keys(limits) as MediaKind[]

const extensions: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
  'audio/mpeg': 'mp3',
  'audio/wav': 'wav',
  'audio/ogg': 'ogg',
  'audio/mp4': 'm4a',
  'video/mp4': 'mp4',
  'video/webm': 'webm',
}
export const extensionOf = (mime: string) => extensions[mime] ?? 'bin'

/** A file's real type from its first 16 bytes, whatever its name says. Null if the blog can't show it. */
export const sniff = (bytes: Uint8Array): string | null => {
  const text = (from: number, to: number) => String.fromCharCode(...bytes.subarray(from, to))
  const starts = (...head: number[]) => head.every((byte, i) => bytes[i] === byte)
  if (starts(0xff, 0xd8, 0xff)) return 'image/jpeg'
  if (starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return 'image/png'
  if (text(0, 4) === 'RIFF' && text(8, 12) === 'WEBP') return 'image/webp'
  if (text(0, 4) === 'RIFF' && text(8, 12) === 'WAVE') return 'audio/wav'
  if (text(0, 4) === 'OggS') return 'audio/ogg'
  if (starts(0x1a, 0x45, 0xdf, 0xa3)) return 'video/webm'
  if (text(0, 3) === 'ID3' || (bytes[0] === 0xff && (bytes[1]! & 0xe6) === 0xe2)) return 'audio/mpeg'
  if (text(4, 8) === 'ftyp') {
    const brand = text(8, 12)
    if (brand === 'avif' || brand === 'avis') return 'image/avif'
    if (brand.startsWith('M4A') || brand.startsWith('M4B')) return 'audio/mp4'
    if (/^(isom|iso\d|mp4\d|avc1|M4V |dash|MSNV)$/.test(brand)) return 'video/mp4'
  }
  return null
}

/** Checks a file before it is uploaded. Storage checks type and size again. */
export const checkFile = async (file: Blob, wanted?: MediaKind): Promise<{ kind: MediaKind; mime: string } | { problem: string }> => {
  const mime = sniff(new Uint8Array(await file.slice(0, 16).arrayBuffer()))
  const kind = kinds.find((k) => mime && limits[k].types.includes(mime))
  if (!mime || !kind) return { problem: 'This isn’t a file type the blog can show.' }
  if (wanted && kind !== wanted) return { problem: `This has to be ${wanted === 'video' ? 'a video' : wanted === 'image' ? 'an image' : 'an audio file'}.` }
  if (file.size > limits[kind].bytes) return { problem: `This is ${formatBytes(file.size)}. The limit is ${formatBytes(limits[kind].bytes)}.` }
  return { kind, mime }
}

export const formatBytes = (bytes: number) => (bytes < MB ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / MB).toFixed(1).replace(/\.0$/, '')} MB`)
