import { useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router'
import { guards } from '../../components/blades/Guard'
import type { Blade } from '../../content/sections'
import { useLoad } from '../../hooks/useLoad'
import { loadPost, type Label, type LabelKind, type Media, type Post, type PostSummary } from './api'
import { longDate } from './dates'
import { Hero } from './Hero'
import { MediaView } from './MediaView'
import { Loading, LoadFailed, Notice } from './Notice'
import { PostBody } from './PostBody'
import { usePageTitle } from './Shell'

/** The blade's guard, closing the post the way a seal closes a letter. */
function EndMark({ blade }: { blade: Blade }) {
  return (
    <svg viewBox="-120 -120 240 240" className="mx-auto mt-16 size-20" aria-hidden="true">
      {guards[blade]}
    </svg>
  )
}

function Labels({ kind, title, labels }: { kind: LabelKind; title: string; labels: readonly Label[] }) {
  if (labels.length === 0) return null
  return (
    <p>
      <span className="text-muted">{title}: </span>
      {labels.map((label, i) => (
        <span key={label.slug}>
          {i > 0 && ', '}
          <Link to={`/blog?${kind}=${label.slug}`} className="text-link">
            {label.name}
          </Link>
        </span>
      ))}
    </p>
  )
}

/** The post itself, shared by the public page and the editor's preview. */
export function PostContent({ post, media }: { post: Pick<Post, 'body' | 'blade' | 'cover'>; media: ReadonlyMap<string, Media> }) {
  return (
    <>
      {post.cover && (
        <div className="mb-12">
          <MediaView item={post.cover} eager />
        </div>
      )}
      <PostBody body={post.body} media={media} />
      <EndMark blade={post.blade} />
    </>
  )
}

/** The top of a post under its blade's opening, with `below` after the cut. Also the editor's preview. */
export function PostHero({ post, below }: { post: Pick<Post, 'title' | 'excerpt' | 'blade' | 'published_at'>; below: ReactNode }) {
  return (
    <Hero blade={post.blade} below={below}>
      <div className="quiet w-fit">
        <h1 id="page-title" className="post-title font-display font-black">
          {post.title}
        </h1>
        {post.excerpt && <p className="mt-6 max-w-[36ch] text-2xl leading-snug">{post.excerpt}</p>}
        <p className="mt-6 text-base text-muted">
          <time dateTime={post.published_at}>{longDate(post.published_at)}</time>
        </p>
      </div>
    </Hero>
  )
}

/** Everything under a post's title. */
function Rest({ post, media, newer, older }: NonNullable<Awaited<ReturnType<typeof loadPost>>>) {
  return (
    <div className="mx-auto max-w-[44rem] pt-6">
      <article aria-labelledby="page-title">
        <PostContent post={post} media={media} />
      </article>
      <div className="mt-12 space-y-1 text-base">
        <Labels kind="category" title="Filed under" labels={post.categories} />
        <Labels kind="tag" title="Tags" labels={post.tags} />
      </div>
      <nav aria-label="More posts" className="mt-12 grid gap-8 border-t border-divider pt-8 sm:grid-cols-2">
        {older && (
          <Link to={`/blog/${older.slug}`} className="group">
            <span className="block text-base text-muted">Older</span>
            <span className="font-display text-3xl leading-tight font-extrabold group-hover:text-accent">{older.title}</span>
          </Link>
        )}
        {newer && (
          <Link to={`/blog/${newer.slug}`} className="group sm:col-start-2 sm:text-right">
            <span className="block text-base text-muted">Newer</span>
            <span className="font-display text-3xl leading-tight font-extrabold group-hover:text-accent">{newer.title}</span>
          </Link>
        )}
      </nav>
      <Link to="/blog" className="button mt-10">
        See every post
      </Link>
    </div>
  )
}

export function PostPage() {
  const { slug = '' } = useParams()
  const [found, setFound] = useState<PostSummary | null>(null)
  const { data, failed, loading, reload } = useLoad(slug, () => loadPost(slug, setFound))
  // Its title shows while its files are still on their way
  const head = data?.post ?? (loading && found?.slug === slug ? found : undefined)
  usePageTitle(head?.title)

  if (failed) return <LoadFailed what="This post" onRetry={reload} />
  if (!head)
    return loading ? (
      <Loading what="the post" />
    ) : (
      <Notice title="No post here">
        <p className="max-w-[50ch]">It may have moved or been taken down.</p>
        <Link to="/blog" className="button button-primary">
          See every post
        </Link>
      </Notice>
    )

  return (
    <>
      <Link to="/blog" className="back-to-posts">
        <svg viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M9 4 3 10l6 6M3 10h14" />
        </svg>
        All posts
      </Link>
      <PostHero
        post={head}
        below={data ? <Rest {...data} /> : <p role="status" className="mx-auto min-h-svh max-w-[44rem] pt-6 text-xl text-muted">Loading the post…</p>}
      />
    </>
  )
}
