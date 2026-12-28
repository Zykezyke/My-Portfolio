import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useLoad } from '../../hooks/useLoad'
import { listCategories, listPins, listPosts, PAGE_SIZE, type LabelKind, type PostSummary } from './api'
import { longDate } from './dates'
import { Hero } from './Hero'
import { LoadFailed } from './Notice'
import { SheathedSword } from '../../components/blades/SheathedSword'
import { prepare } from '../../sound/sound'
import { usePageTitle } from './Shell'

/** Milliseconds the opening waits for the leading post, whose blade it belongs to. */
const WAITS = 4000

const labelKinds = ['category', 'tag'] as const

function Meta({ post }: { post: PostSummary }) {
  return (
    <p className="text-base text-muted">
      <time dateTime={post.published_at}>{longDate(post.published_at)}</time>
      {post.categories.length > 0 && `, in ${post.categories.map((c) => c.name).join(', ')}`}
    </p>
  )
}

/** Posts as sheathed swords on a rack. Pointing at one draws its blade a little. */
function Rack({ posts }: { posts: readonly PostSummary[] }) {
  // A post opens as soon as it is there
  useEffect(() => prepare([...new Set(posts.map(({ blade }) => blade))]), [posts])
  return (
    <ul className="rack">
      {posts.map((post) => (
        <li key={post.id} data-blade={post.blade}>
          <article className="rack-row">
            <SheathedSword blade={post.blade} />
            <div className="grid gap-x-16 gap-y-3 md:grid-cols-[1.2fr_1fr]">
              <h3 className="text-5xl leading-none">
                <Link to={`/blog/${post.slug}`} className="rack-link">
                  {post.title}
                </Link>
              </h3>
              <div className="space-y-2">
                {post.excerpt && <p className="max-w-[58ch]">{post.excerpt}</p>}
                <Meta post={post} />
              </div>
            </div>
          </article>
        </li>
      ))}
    </ul>
  )
}

export function BlogIndex() {
  usePageTitle('Blog')
  const [params, setParams] = useSearchParams()
  const kind = labelKinds.find((k) => params.has(k))
  const slug = kind && params.get(kind)
  const filter = kind && slug ? { kind: kind as LabelKind, slug } : undefined
  const pages = Math.max(1, Math.min(50, Number(params.get('pages')) || 1))

  // The main pin leads the page, or else the newest post, whatever the list below is filtered to
  const lead = useLoad('lead', async () => {
    const [{ posts }, categories, pins] = await Promise.all([listPosts(1), listCategories(), listPins()])
    return { first: pins.main ?? posts[0], pinned: !!pins.main, second: pins.secondary, categories }
  })
  const list = useLoad(`${kind} ${slug} ${pages}`, () => listPosts(pages, filter))

  const [late, setLate] = useState(false)
  useEffect(() => {
    if (lead.data) return
    const timer = window.setTimeout(() => setLate(true), WAITS)
    return () => window.clearTimeout(timer)
  }, [lead.data])

  if (lead.failed) return <LoadFailed what="The blog" onRetry={lead.reload} />
  const { first, pinned, second, categories = [] } = lead.data ?? {}

  const showAll = (next: Record<string, string>) => setParams(next, { preventScrollReset: true, replace: true })
  const chips = [
    { text: 'All posts', to: {}, on: !filter },
    ...categories.map((c) => ({ text: c.name, to: { category: c.slug }, on: filter?.kind === 'category' && filter.slug === c.slug })),
  ]

  return (
    <Hero
      // One that has opened keeps its blade
      blade={(!late && first?.blade) || 'enten'}
      waiting={lead.loading && !late}
      below={
        (first || lead.loading) && (
          <div className="pt-6">
            {second && (
              <section aria-labelledby="also-pinned" className="mb-10">
                <h2 id="also-pinned" className="text-4xl leading-none">
                  Also pinned
                </h2>
                <div className="mt-6">
                  <Rack posts={[second]} />
                </div>
              </section>
            )}
            <h2 className="text-6xl leading-none">Every post</h2>
            {(chips.length > 1 || filter) && (
              <ul aria-label="Show posts in" className="mt-6 flex flex-wrap gap-3">
                {chips.map(({ text, to, on }) => (
                  <li key={`${Object.keys(to)[0]} ${text}`}>
                    <button type="button" className="button chip" aria-pressed={on} onClick={() => showAll(to as Record<string, string>)}>
                      {text}
                    </button>
                  </li>
                ))}
                {filter?.kind === 'tag' && (
                  <li>
                    <button type="button" className="button chip" aria-pressed>
                      Tag: {filter.slug}
                    </button>
                  </li>
                )}
              </ul>
            )}
            <div aria-live="polite" aria-busy={list.loading} className="mt-10">
              {list.failed ? (
                <div className="space-y-4">
                  <p>These posts didn’t load.</p>
                  <button type="button" className="button" onClick={list.reload}>
                    Try again
                  </button>
                </div>
              ) : !list.data ? (
                <p className="min-h-96 text-muted">Loading posts…</p>
              ) : list.data.posts.length === 0 ? (
                <p>No posts here yet.</p>
              ) : (
                <>
                  <Rack posts={list.data.posts} />
                  {list.data.total > pages * PAGE_SIZE && (
                    <button
                      type="button"
                      className="button mt-12"
                      onClick={() => showAll({ ...(filter ? { [filter.kind]: filter.slug } : {}), pages: String(pages + 1) })}
                    >
                      Show older posts
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        )
      }
    >
      <h1 id="page-title" className="blog-title font-display font-black">
        Blog
      </h1>
      {first ? (
        <article className="quiet mt-8 max-w-[44rem]">
          <p className="text-base font-semibold text-accent">{pinned ? 'Pinned post' : 'Newest post'}</p>
          <h2 className="mt-2 text-6xl leading-none">
            <Link to={`/blog/${first.slug}`} className="hover:text-accent">
              {first.title}
            </Link>
          </h2>
          {first.excerpt && <p className="mt-4 max-w-[52ch] text-xl">{first.excerpt}</p>}
          <div className="mt-3">
            <Meta post={first} />
          </div>
          <Link to={`/blog/${first.slug}`} className="button button-primary mt-6" aria-label={`Read it: ${first.title}`}>
            Read it
          </Link>
        </article>
      ) : lead.loading ? (
        <p role="status" className="quiet mt-8 min-h-72 text-xl text-muted">
          Loading the first post…
        </p>
      ) : (
        <p className="quiet mt-8 max-w-[34ch] text-2xl">Nothing is published yet. The first post will appear here.</p>
      )}
    </Hero>
  )
}
