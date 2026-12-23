import { useEffect, useRef, useState } from 'react'
import { useBeforeUnload, useBlocker, useNavigate, useParams } from 'react-router'
import { bladeNames } from '../../content/sections'
import { useLoad } from '../../hooks/useLoad'
import { slugify } from '../../lib/validation/slug'
import { embedCode } from '../blog/mediaRefs'
import { PostContent as PostView, PostHero } from '../blog/PostPage'
import { addLabel, deletePost, discardEdits, explain, listEveryLabel, listLibrary, loadForEditing, mediaIdsOf, saveEdits, savePost, type LabelRow, type LabelTable, type LibraryItem, type PostContent, type SavedPost, type Status } from './api'
import { BladePicker } from './BladePicker'
import { dropBackup, keepBackup, readBackup } from './backup'
import { Confirm, Dialog } from './Dialog'
import { Field } from './Field'
import { MediaGrid } from './Library'
import { block, prefix, wrap, type Selection } from './markdown'
import { useAutosave } from './useAutosave'

const tools: [name: string, apply: (selection: Selection) => Selection][] = [
  ['Heading', (s) => prefix(s, '## ')],
  ['Bold', (s) => wrap(s, '**')],
  ['Italic', (s) => wrap(s, '*')],
  ['Link', (s) => wrap(s, '[', '](https://)', 'link text')],
  ['List', (s) => prefix(s, '- ')],
  ['Numbers', (s) => prefix(s, (i) => `${i + 1}. `)],
  ['Quote', (s) => prefix(s, '> ')],
  ['Code', (s) => (s.text.slice(s.from, s.to).includes('\n') ? wrap(s, '```\n', '\n```') : wrap(s, '`', '`', 'code'))],
  ['Line', (s) => block(s, '---')],
]

/** ISO time to the value a datetime-local input takes, in the owner's own time zone. */
const toLocal = (iso: string | null) => {
  if (!iso) return ''
  const date = new Date(iso)
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
}

function LabelPicker({ table, title, one, all, chosen, onChoose, onAdded }: { table: LabelTable; title: string; one: string; all: readonly LabelRow[]; chosen: readonly string[]; onChoose: (ids: string[]) => void; onAdded: () => void }) {
  const [name, setName] = useState('')
  const [problem, setProblem] = useState('')
  const add = async () => {
    const slug = slugify(name)
    if (!slug) return
    try {
      const id = all.find((label) => label.slug === slug)?.id ?? (await addLabel(table, name.trim(), slug))
      if (!chosen.includes(id)) onChoose([...chosen, id])
      onAdded()
      setName('')
      setProblem('')
    } catch (error) {
      console.error(error)
      setProblem(explain(error))
    }
  }
  return (
    <fieldset>
      <legend className="font-semibold">{title}</legend>
      <div className="mt-1 max-h-52 overflow-y-auto">
        {all.map((label) => (
          <label key={label.id} className="flex min-h-9 items-center gap-3 text-base">
            <input type="checkbox" className="size-4 accent-accent" checked={chosen.includes(label.id)} onChange={(event) => onChoose(event.target.checked ? [...chosen, label.id] : chosen.filter((id) => id !== label.id))} />
            {label.name}
          </label>
        ))}
      </div>
      <div className="mt-2 flex gap-2">
        <input
          className="input min-w-0 grow"
          aria-label={`New ${one}`}
          placeholder={`New ${one}`}
          maxLength={60}
          value={name}
          onChange={(event) => setName(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== 'Enter') return
            event.preventDefault()
            void add()
          }}
        />
        <button type="button" className="button min-h-11 px-4" onClick={() => void add()}>
          Add
        </button>
      </div>
      {problem && (
        <p role="alert" className="problem mt-2 text-base">
          {problem}
        </p>
      )}
    </fieldset>
  )
}

/** The post as visitors get it, opening included. `today` stands in until it has a date. */
function Preview({ content, today }: { content: PostContent; today: string }) {
  const ids = mediaIdsOf(content)
  const { data, failed, reload } = useLoad(ids.join(), () => (ids.length ? listLibrary(ids) : Promise.resolve([])))
  // The page wears the post's blade while it is shown, then goes back to the admin's own
  useEffect(() => () => void (document.documentElement.dataset.blade = 'kuregumo'), [])
  // On a phone the blades fill the screen, so go down to where the opening plays
  const page = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (window.matchMedia('(max-width: 40rem)').matches) page.current?.scrollIntoView({ block: 'start', behavior: 'instant' })
  }, [content.blade])
  const media = new Map(data?.map((item) => [item.id, item]))
  return (
    <div ref={page} className="full-bleed">
      <PostHero
        post={{ title: content.title || 'Untitled', excerpt: content.excerpt, blade: content.blade, published_at: content.published_at ?? today }}
        below={
          <div className="mx-auto max-w-[44rem] pt-6">
            {failed ? (
              <button type="button" className="button" onClick={reload}>
                The preview’s files didn’t load. Try again
              </button>
            ) : !data ? (
              <p className="text-muted">Loading the preview…</p>
            ) : (
              <PostView post={{ body: content.body, blade: content.blade, cover: (content.cover_id && media.get(content.cover_id)) || null }} media={media} />
            )}
          </div>
        }
      />
    </div>
  )
}

type Asking = 'publish' | 'update' | 'discard' | 'unpublish' | 'archive' | 'restore' | 'delete' | null

function EditorForm({ saved }: { saved: SavedPost }) {
  const { id } = saved
  const navigate = useNavigate()
  const start = saved.edits ?? saved.content
  const [content, setContent] = useState(start)
  /** What visitors see, or the last saved draft. */
  const [live, setLive] = useState(saved.content)
  const [status, setStatus] = useState<Status>(saved.status)
  const [hasEdits, setHasEdits] = useState(saved.edits !== null)
  const [backup, setBackup] = useState(() => {
    const found = readBackup(id)
    return found && JSON.stringify(found) !== JSON.stringify(start) ? found : null
  })
  const [view, setView] = useState<'write' | 'preview'>('write')
  const [picking, setPicking] = useState<'embed' | 'cover' | null>(null)
  const [asking, setAsking] = useState<Asking>(null)
  // The address follows the title until the owner edits it or the post has gone live
  const [ownSlug, setOwnSlug] = useState(start.slug !== '' && start.slug !== slugify(start.title))
  const version = useRef(saved.version)
  const deleted = useRef(false)
  const text = useRef<HTMLTextAreaElement>(null)
  const labels = useLoad('labels', listEveryLabel)
  const [cover, setCover] = useState<LibraryItem | null>(null)
  const loadedCover = useLoad(`cover ${start.cover_id}`, async () => (start.cover_id ? ((await listLibrary([start.cover_id]))[0] ?? null) : null))
  const shownCover = content.cover_id === null ? null : cover?.id === content.cover_id ? cover : loadedCover.data?.id === content.cover_id ? loadedCover.data : null

  const isLive = status === 'published'
  const autosave = useAutosave(content, async (next) => {
    if (isLive) {
      await saveEdits(id, next)
      setHasEdits(true)
    } else {
      version.current = (await savePost(id, next, status, version.current)).version
      setLive(next)
    }
    dropBackup(id)
  })
  const { state, error, flush, settle } = autosave
  const pending = state !== 'saved'

  const change = (next: Partial<PostContent>) =>
    setContent((now) => {
      const merged = { ...now, ...next }
      if ('title' in next && !ownSlug && !isLive) merged.slug = slugify(merged.title)
      keepBackup(id, merged)
      return merged
    })

  useBeforeUnload((event) => {
    if (pending) event.preventDefault()
  })
  const blocker = useBlocker(({ currentLocation, nextLocation }) => pending && !deleted.current && currentLocation.pathname !== nextLocation.pathname)

  const format = (apply: (selection: Selection) => Selection) => {
    const field = text.current!
    const next = apply({ text: content.body, from: field.selectionStart, to: field.selectionEnd })
    change({ body: next.text })
    requestAnimationFrame(() => {
      field.focus()
      field.setSelectionRange(next.from, next.to)
    })
  }

  /** Saves everything under a new status, which is what makes it public or takes it down. */
  const moveTo = async (next: Status, from: PostContent = content) => {
    // Let a running autosave finish, so it can't land after this save
    await flush()
    const result = await savePost(id, from, next, version.current)
    version.current = result.version
    const settled = { ...from, published_at: result.published_at }
    settle(settled)
    setContent(settled)
    setLive(settled)
    setStatus(next)
    setHasEdits(false)
    dropBackup(id)
  }

  const missing = [!content.title.trim() && 'a title', !content.slug && 'an address', !content.body.trim() && 'some text'].filter(Boolean)
  const scheduled = content.published_at !== null && new Date(content.published_at).getTime() > saved.openedAt
  const edited = hasEdits || (isLive && pending)
  const statusText = status === 'published' ? (edited ? 'Published, with edits visitors can’t see yet' : 'Published') : status === 'draft' ? 'Draft, only you can see it' : 'Archived, only you can see it'
  const saveText = { saved: 'All changes saved', unsaved: 'Not saved yet', saving: 'Saving…', failed: 'Not saved' }[state]

  return (
    <>
      {view === 'write' && <h1 className="sr-only">Edit post</h1>}
      <div className="editor-bar">
        <div className="mr-auto text-base">
          <p className="font-semibold">{statusText}</p>
          <p role="status" className={state === 'failed' ? 'problem' : 'text-muted'}>
            {saveText}
          </p>
        </div>
        <div role="group" aria-label="View" className="flex">
          {(['write', 'preview'] as const).map((v) => (
            <button key={v} type="button" className="button chip first:rounded-r-none last:rounded-l-none last:border-l-0" aria-pressed={view === v} onClick={() => setView(v)}>
              {v === 'write' ? 'Write' : 'Preview'}
            </button>
          ))}
        </div>
        {!isLive && (
          <button type="button" className="button min-h-11" disabled={state === 'saved' || state === 'saving'} onClick={() => void flush().catch(() => {})}>
            Save
          </button>
        )}
        {status !== 'archived' && (
          <button type="button" className="button button-primary min-h-11" disabled={isLive && !edited} onClick={() => setAsking(isLive ? 'update' : 'publish')}>
            {isLive ? 'Update post' : 'Publish'}
          </button>
        )}
      </div>

      {state === 'failed' && (
        <p role="alert" className="problem mt-4">
          {explain(error)}{' '}
          <button type="button" className="text-link" onClick={() => void flush().catch(() => {})}>
            Try saving again
          </button>
        </p>
      )}
      {backup && (
        <div role="alert" className="mt-4 flex flex-wrap items-center gap-3 bg-tint p-4">
          <p className="mr-auto">This browser has changes to this post that were never saved.</p>
          <button
            type="button"
            className="button min-h-11"
            onClick={() => {
              setContent(backup)
              setBackup(null)
            }}
          >
            Restore them
          </button>
          <button
            type="button"
            className="button min-h-11"
            onClick={() => {
              dropBackup(id)
              setBackup(null)
            }}
          >
            Discard them
          </button>
        </div>
      )}

      <BladePicker blade={content.blade} onChoose={(blade) => change({ blade })} />

      {view === 'preview' ? (
        <Preview content={content} today={new Date(saved.openedAt).toISOString()} />
      ) : (
        <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="space-y-6">
            <label className="field">
              Title
              <input className="title-field font-display text-4xl" maxLength={200} value={content.title} onChange={(event) => change({ title: event.target.value })} />
            </label>
            <Field label="Summary" hint="One or two sentences, shown on the blog’s front page.">{(props) => <textarea {...props} rows={2} maxLength={500} value={content.excerpt} onChange={(event) => change({ excerpt: event.target.value })} />}</Field>
            <div>
              <div role="group" aria-label="Formatting" className="flex flex-wrap gap-1">
                {tools.map(([name, apply]) => (
                  <button key={name} type="button" className="tool" onClick={() => format(apply)}>
                    {name}
                  </button>
                ))}
                <button type="button" className="tool" onClick={() => setPicking('embed')}>
                  Add media
                </button>
              </div>
              <Field label={<span className="sr-only">Text</span>} hint="Written in Markdown. The buttons add the marks for you." className="mt-2">{(props) => <textarea {...props} ref={text} className="body-field" value={content.body} maxLength={200000} spellCheck onChange={(event) => change({ body: event.target.value })} />}</Field>
            </div>
          </div>

          <aside aria-label="Post settings" className="space-y-7">
            <Field label="Address" hint={<>/blog/{content.slug || '…'}</>}>{(props) => <input {...props}
                value={content.slug}
                maxLength={100}
                spellCheck={false}
                onChange={(event) => {
                  setOwnSlug(true)
                  change({ slug: event.target.value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-/, '') })
                }}
                onBlur={() => change({ slug: slugify(content.slug) })}
              />}</Field>
              {isLive && content.slug !== live.slug && <span className="problem text-base">Links to the old address will stop working.</span>}
            <Field label="Publication date" hint="Leave empty to use the moment you publish. A later date schedules the post.">{(props) => <input {...props} type="datetime-local" value={toLocal(content.published_at)} onChange={(event) => change({ published_at: event.target.value ? new Date(event.target.value).toISOString() : null })} />}</Field>
            <div>
              <p className="font-semibold">Cover image</p>
              {shownCover && <img src={shownCover.url} alt={shownCover.alt} className="mt-2 max-h-48 rounded" />}
              <div className="mt-2 flex flex-wrap gap-2">
                <button type="button" className="button min-h-11 px-4" onClick={() => setPicking('cover')}>
                  {content.cover_id ? 'Change cover' : 'Choose cover'}
                </button>
                {content.cover_id && (
                  <button type="button" className="button min-h-11 px-4" onClick={() => change({ cover_id: null })}>
                    Remove cover
                  </button>
                )}
              </div>
            </div>
            {labels.failed && (
              <button type="button" className="button" onClick={labels.reload}>
                Categories didn’t load. Try again
              </button>
            )}
            <LabelPicker table="categories" title="Categories" one="category" all={labels.data?.categories ?? []} chosen={content.category_ids} onChoose={(category_ids) => change({ category_ids })} onAdded={labels.reload} />
            <LabelPicker table="sections" title="Sections" one="section" all={labels.data?.sections ?? []} chosen={content.section_ids} onChoose={(section_ids) => change({ section_ids })} onAdded={labels.reload} />
            <LabelPicker table="tags" title="Tags" one="tag" all={labels.data?.tags ?? []} chosen={content.tag_ids} onChoose={(tag_ids) => change({ tag_ids })} onAdded={labels.reload} />
            <div className="flex flex-wrap gap-2 border-t border-divider pt-6">
              {isLive && !scheduled && (
                <a className="button min-h-11 px-4" href={`/blog/${live.slug}`} target="_blank" rel="noreferrer">
                  View post
                </a>
              )}
              {edited && (
                <button type="button" className="button min-h-11 px-4" onClick={() => setAsking('discard')}>
                  Discard edits
                </button>
              )}
              {isLive && (
                <button type="button" className="button min-h-11 px-4" onClick={() => setAsking('unpublish')}>
                  Unpublish
                </button>
              )}
              {status === 'archived' ? (
                <button type="button" className="button min-h-11 px-4" onClick={() => setAsking('restore')}>
                  Move to drafts
                </button>
              ) : (
                <button type="button" className="button min-h-11 px-4" onClick={() => setAsking('archive')}>
                  Archive
                </button>
              )}
              <button type="button" className="button min-h-11 px-4" onClick={() => setAsking('delete')}>
                Delete
              </button>
            </div>
          </aside>
        </div>
      )}

      {picking && (
        <Dialog title={picking === 'cover' ? 'Choose a cover' : 'Add media'} onClose={() => setPicking(null)} wide>
          <div className="mt-6">
            <MediaGrid
              only={picking === 'cover' ? 'image' : undefined}
              onPick={(item) => {
                if (picking === 'cover') {
                  setCover(item)
                  change({ cover_id: item.id })
                } else format((selection) => block(selection, embedCode(item)))
                setPicking(null)
              }}
            />
          </div>
          <button type="button" className="button mt-8" onClick={() => setPicking(null)}>
            Cancel
          </button>
        </Dialog>
      )}

      {(asking === 'publish' || asking === 'update') &&
        (missing.length > 0 ? (
          <Dialog title="Not ready yet" onClose={() => setAsking(null)}>
            <p className="mt-4">This post still needs {missing.join(' and ')}.</p>
            <button type="button" className="button mt-6" onClick={() => setAsking(null)}>
              Keep writing
            </button>
          </Dialog>
        ) : (
          <Confirm title={asking === 'publish' ? 'Publish this post?' : 'Update this post?'} action={asking === 'publish' ? (scheduled ? 'Schedule' : 'Publish') : 'Update'} onClose={() => setAsking(null)} onConfirm={() => moveTo('published')}>
            <p>
              {scheduled ? `Anyone can read it from ${new Date(content.published_at!).toLocaleString('en', { dateStyle: 'long', timeStyle: 'short' })}, at ` : 'Anyone will be able to read it at '}
              <span className="wrap-anywhere">/blog/{content.slug}</span>. Its blade is {bladeNames[content.blade]}.
            </p>
          </Confirm>
        ))}
      {asking === 'discard' && (
        <Confirm
          title="Discard your edits?"
          action="Discard edits"
          onClose={() => setAsking(null)}
          onConfirm={async () => {
            await flush().catch(() => {})
            await discardEdits(id)
            settle(live)
            setContent(live)
            setHasEdits(false)
            dropBackup(id)
          }}
        >
          <p>The post goes back to what visitors see now. The edits can’t be recovered.</p>
        </Confirm>
      )}
      {asking === 'unpublish' && (
        <Confirm title="Unpublish this post?" action="Unpublish" onClose={() => setAsking(null)} onConfirm={() => moveTo('draft')}>
          <p>Visitors can’t read it any more. It becomes a draft{edited && ', with your unpublished edits kept'}. Files someone already opened can keep working for up to an hour.</p>
        </Confirm>
      )}
      {asking === 'archive' && (
        <Confirm title="Archive this post?" action="Archive" onClose={() => setAsking(null)} onConfirm={() => moveTo('archived')}>
          <p>{isLive ? 'Visitors can’t read it any more.' : 'It leaves your drafts.'} You can bring it back later.</p>
        </Confirm>
      )}
      {asking === 'restore' && (
        <Confirm title="Move this post to drafts?" action="Move to drafts" onClose={() => setAsking(null)} onConfirm={() => moveTo('draft')}>
          <p>Only you will see it until you publish it.</p>
        </Confirm>
      )}
      {asking === 'delete' && (
        <Confirm
          title="Delete this post?"
          action="Delete post"
          onClose={() => setAsking(null)}
          onConfirm={async () => {
            await flush().catch(() => {})
            await deletePost(id)
            dropBackup(id)
            deleted.current = true
            await navigate('/admin/blog')
          }}
        >
          <p>“{content.title || 'Untitled'}” will be gone for good. Its pictures and other files stay in the library.</p>
        </Confirm>
      )}
      {blocker.state === 'blocked' && (
        <Confirm
          title="Save before leaving?"
          action="Save and leave"
          onClose={() => blocker.reset?.()}
          onConfirm={async () => {
            await flush()
            blocker.proceed?.()
          }}
        >
          <p>Your last changes aren’t saved yet.</p>
        </Confirm>
      )}
    </>
  )
}

export function Editor() {
  const { id = '' } = useParams()
  const { data, failed, loading, reload } = useLoad(id, () => loadForEditing(id))
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [id])
  if (failed)
    return (
      <button type="button" className="button" onClick={reload}>
        This post didn’t load. Try again
      </button>
    )
  if (loading) return <p className="text-muted">Loading the post…</p>
  if (!data) return <p>This post doesn’t exist. It may have been deleted.</p>
  return <EditorForm key={id} saved={data} />
}
