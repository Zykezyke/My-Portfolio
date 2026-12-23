import { useEffect, useMemo, useRef, useState } from 'react'
import { signFiles, type Media } from './api'

/** An image, sound or video from the library, with its caption. */
export function MediaView({ item, alt = item.alt, caption = item.caption, eager = false }: { item: Media; alt?: string; caption?: string; eager?: boolean }) {
  const [url, setUrl] = useState(item.url)
  const tried = useRef(false)
  const captions = useMemo(
    () => (item.captions_vtt ? URL.createObjectURL(new Blob([item.captions_vtt], { type: 'text/vtt' })) : undefined),
    [item.captions_vtt],
  )
  useEffect(() => () => {
    if (captions) URL.revokeObjectURL(captions)
  }, [captions])

  // Signed addresses last an hour. Someone who left the page open gets one new address.
  const renew = () => {
    if (tried.current) return
    tried.current = true
    signFiles([item]).then((urls) => setUrl(urls.get(item.path) ?? url), console.error)
  }

  const size = { width: item.width ?? undefined, height: item.height ?? undefined }
  return (
    <figure className="media">
      {item.kind === 'image' && <img src={url} alt={alt} {...size} loading={eager ? 'eager' : 'lazy'} onError={renew} />}
      {item.kind === 'audio' && <audio src={url} controls preload="metadata" aria-label={alt || caption || 'Audio'} onError={renew} />}
      {item.kind === 'video' && (
        <video src={url} poster={item.poster?.url} controls preload="metadata" playsInline aria-label={alt || caption || 'Video'} {...size} onError={renew}>
          {captions && <track kind="captions" src={captions} label="Captions" default />}
        </video>
      )}
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  )
}
