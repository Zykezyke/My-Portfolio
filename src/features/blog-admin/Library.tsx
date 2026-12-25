import { useId, useState, type FormEvent } from 'react'
import { useLoad } from '../../hooks/useLoad'
import { checkFile, formatBytes, kinds, limits, type MediaKind } from '../../lib/validation/media'
import { MediaView } from '../blog/MediaView'
import { deleteMedia, describeMedia, explain, listLibrary, replaceMedia, uploadMedia, type LibraryItem } from './api'
import { Confirm, Dialog } from './Dialog'
import { Field } from './Field'

interface Upload {
  key: string
  name: string
  share: number
  problem?: string
}

const kindNames: Record<MediaKind, string> = { image: 'Images', audio: 'Audio', video: 'Video' }
const labelOf = (item: LibraryItem) => item.alt || item.filename

function Thumbnail({ item }: { item: LibraryItem }) {
  const picture = item.kind === 'image' ? item.url : item.poster?.url
  return (
    <span className="thumbnail">
      {picture ? <img src={picture} alt="" loading="lazy" /> : <span className="font-display text-3xl font-extrabold text-muted">{item.mime.split('/')[1]!.toUpperCase()}</span>}
    </span>
  )
}

/** Alt text, caption, poster and captions for one file, plus replace and delete. */
function Details({ item, images, onChange, onClose }: { item: LibraryItem; images: readonly LibraryItem[]; onChange: () => void; onClose: () => void }) {
  const [message, setMessage] = useState<{ bad: boolean; text: string } | null>(null)
  const [vtt, setVtt] = useState(item.captions_vtt)
  const [deleting, setDeleting] = useState(false)
  const fail = (error: unknown) => {
    console.error(error)
    setMessage({ bad: true, text: explain(error) })
  }

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    try {
      await describeMedia(item.id, {
        alt: String(data.get('alt')).trim(),
        caption: String(data.get('caption')).trim(),
        ...(item.kind === 'video' ? { poster_id: String(data.get('poster')) || null, captions_vtt: vtt } : {}),
      })
      onChange()
      onClose()
    } catch (error) {
      fail(error)
    }
  }
  const replace = async (file: File | undefined) => {
    if (!file) return
    const checked = await checkFile(file, item.kind)
    if ('problem' in checked) return setMessage({ bad: true, text: checked.problem })
    try {
      await replaceMedia(item, file, checked.mime, (share) => setMessage({ bad: false, text: `Uploading ${Math.round(share * 100)}%` }))
      onChange()
      onClose()
    } catch (error) {
      fail(error)
    }
  }
  const readCaptions = async (file: File | undefined) => {
    if (!file) return
    const text = file.size <= 500_000 ? (await file.text()).replace(/^\uFEFF/, '') : ''
    if (!text.startsWith('WEBVTT')) return setMessage({ bad: true, text: 'Captions have to be a WebVTT (.vtt) file under 500 KB.' })
    setVtt(text)
    setMessage({ bad: false, text: 'Captions added. Save to keep them.' })
  }

  return (
    <Dialog title={item.filename} onClose={onClose} wide>
      <div className="mt-6 grid gap-8 md:grid-cols-2">
        <div>
          <MediaView key={item.url} item={item} caption="" />
          <p className="mt-4 text-base text-muted">
            {item.mime}, {formatBytes(item.size)}
            {item.width && `, ${item.width} by ${item.height}`}
          </p>
          {item.posts.length > 0 && <p className="mt-2 text-base">Used in: {item.posts.map((post) => post.title || 'Untitled').join(', ')}</p>}
        </div>
        <form onSubmit={(event) => void save(event)} className="space-y-5">
          <Field label={item.kind === 'image' ? 'Alt text' : 'Name for screen readers'} hint={item.kind === 'image' ? 'Say what the picture shows, for people who can’t see it.' : 'A short name for the player.'}>{(props) => <textarea {...props} name="alt" rows={2} maxLength={1000} defaultValue={item.alt} />}</Field>
          <label className="field">
            Caption
            <textarea name="caption" rows={2} maxLength={1000} defaultValue={item.caption} />
          </label>
          {item.kind === 'video' && (
            <>
              <label className="field">
                Poster image
                <select name="poster" defaultValue={item.poster_id ?? ''}>
                  <option value="">None</option>
                  {images.map((image) => (
                    <option key={image.id} value={image.id}>
                      {image.filename}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                Captions file {vtt ? '(added)' : '(none)'}
                <input type="file" accept=".vtt,text/vtt" onChange={(event) => void readCaptions(event.target.files?.[0])} />
              </label>
              {vtt && (
                <button type="button" className="text-link text-base" onClick={() => setVtt(null)}>
                  Remove captions
                </button>
              )}
            </>
          )}
          {message && (
            <p role={message.bad ? 'alert' : 'status'} className={message.bad ? 'problem' : ''}>
              {message.text}
            </p>
          )}
          <div className="flex flex-wrap gap-3">
            <button type="submit" className="button button-primary">
              Save details
            </button>
            <button type="button" className="button" onClick={onClose}>
              Close
            </button>
          </div>
          <Field label="Replace with another file" hint="Posts that use this file will show the new one." className="border-t border-divider pt-5">{(props) => <input {...props} type="file" accept={limits[item.kind].types.join()} onChange={(event) => void replace(event.target.files?.[0])} />}</Field>
          <button type="button" className="button" onClick={() => setDeleting(true)}>
            Delete file
          </button>
        </form>
      </div>
      {deleting &&
        (item.posts.length > 0 ? (
          <Dialog title="This file is in use" onClose={() => setDeleting(false)}>
            <p className="mt-4">Take it out of these posts before deleting it: {item.posts.map((post) => post.title || 'Untitled').join(', ')}.</p>
            <button type="button" className="button mt-6" onClick={() => setDeleting(false)}>
              OK
            </button>
          </Dialog>
        ) : (
          <Confirm
            title="Delete this file?"
            action="Delete file"
            onClose={() => setDeleting(false)}
            onConfirm={async () => {
              await deleteMedia(item)
              onChange()
              onClose()
            }}
          >
            <p>{item.filename} will be gone for good.</p>
          </Confirm>
        ))}
    </Dialog>
  )
}

/** The media library. Given `onPick`, choosing a file hands it over instead of opening it. */
export function MediaGrid({ only, onPick }: { only?: MediaKind; onPick?: (item: LibraryItem) => void }) {
  const { data: loaded, failed, loading, reload } = useLoad('library', () => listLibrary())
  const [kept, setKept] = useState<LibraryItem[]>()
  const [search, setSearch] = useState('')
  const [kind, setKind] = useState<MediaKind | ''>(only ?? '')
  const [uploads, setUploads] = useState<Upload[]>([])
  const [openId, setOpenId] = useState<string | null>(null)
  const hint = useId()
  // Keeps the last list on screen while a newer one loads
  if (loaded && loaded !== kept) setKept(loaded)
  const items = loaded ?? kept

  const add = async (files: FileList) => {
    await Promise.all(
      [...files].map(async (file) => {
        const key = crypto.randomUUID()
        const update = (change: Partial<Upload>) => setUploads((all) => all.map((u) => (u.key === key ? { ...u, ...change } : u)))
        setUploads((all) => [...all, { key, name: file.name, share: 0 }])
        const checked = await checkFile(file, only)
        if ('problem' in checked) return update({ problem: checked.problem })
        try {
          await uploadMedia(file, checked, (share) => update({ share }))
          setUploads((all) => all.filter((u) => u.key !== key))
          reload()
        } catch (error) {
          console.error(error)
          update({ problem: `Upload failed. ${explain(error)}` })
        }
      }),
    )
  }

  const shown = items?.filter((item) => (!kind || item.kind === kind) && `${item.filename} ${item.alt} ${item.caption}`.toLowerCase().includes(search.trim().toLowerCase()))
  const open = items?.find((item) => item.id === openId)
  const allowed = only ? [only] : kinds

  return (
    <>
      <div className="grid items-start gap-4 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr]">
        <label className="field">
          Upload files
          <input
            type="file"
            multiple
            accept={allowed.flatMap((k) => limits[k].types).join()}
            aria-describedby={hint}
            onChange={(event) => {
              if (event.target.files) void add(event.target.files)
              event.target.value = ''
            }}
          />
        </label>
        <label className="field">
          Search
          <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} />
        </label>
        {!only && (
          <label className="field">
            Type
            <select value={kind} onChange={(event) => setKind(event.target.value as MediaKind | '')}>
              <option value="">All</option>
              {kinds.map((k) => (
                <option key={k} value={k}>
                  {kindNames[k]}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      <p id={hint} className="hint mt-2">
        {allowed.map((k) => `${kindNames[k]}: ${limits[k].label}`).join('. ')}. {allowed.includes('image') && 'Large pictures are made smaller as you upload them.'}
      </p>

      {uploads.length > 0 && (
        <ul className="mt-6 space-y-3" aria-label="Uploads">
          {uploads.map((upload) => (
            <li key={upload.key} className="text-base">
              <span className="wrap-anywhere">{upload.name}</span>
              {upload.problem ? (
                <span className="flex flex-wrap items-center gap-x-4">
                  <span role="alert" className="problem">
                    {upload.problem}
                  </span>
                  <button type="button" className="text-link min-h-11" onClick={() => setUploads((all) => all.filter((u) => u !== upload))}>
                    Dismiss
                  </button>
                </span>
              ) : (
                <progress className="upload" value={upload.share} max={1} aria-label={`Uploading ${upload.name}`} />
              )}
            </li>
          ))}
        </ul>
      )}

      <div className="mt-8">
        {failed ? (
          <button type="button" className="button" onClick={reload}>
            The library didn’t load. Try again
          </button>
        ) : !shown ? (
          <p className="text-muted">{loading && 'Loading the library…'}</p>
        ) : items!.length === 0 ? (
          <p>The library is empty. Upload a file to use it in a post.</p>
        ) : shown.length === 0 ? (
          <p>No files match.</p>
        ) : (
          <ul className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4">
            {shown.map((item) => (
              <li key={item.id}>
                <button type="button" className="media-card" onClick={() => (onPick ? onPick(item) : setOpenId(item.id))}>
                  <Thumbnail item={item} />
                  <span className="block truncate font-semibold">{labelOf(item)}</span>
                  <span className="block text-sm text-muted">
                    {item.mime.split('/')[1]!.toUpperCase()}, {formatBytes(item.size)}
                    {item.posts.length > 0 && `, in ${item.posts.length === 1 ? '1 post' : `${item.posts.length} posts`}`}
                  </span>
                  {item.kind === 'image' && !item.alt && <span className="block text-sm text-accent">No alt text</span>}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      {open && <Details key={open.id} item={open} images={items!.filter((item) => item.kind === 'image')} onChange={reload} onClose={() => setOpenId(null)} />}
    </>
  )
}

export function Library() {
  return (
    <>
      <h1 className="admin-title mb-8">Media</h1>
      <MediaGrid />
    </>
  )
}
