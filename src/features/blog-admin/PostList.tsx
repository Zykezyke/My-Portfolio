import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useLoad } from '../../hooks/useLoad'
import { longDate } from '../blog/dates'
import { createPost, explain, listAllPosts, type PostRow } from './api'

/** What visitors see of a post, which its status alone doesn't say. */
const stateOf = (post: Pick<PostRow, 'status' | 'published_at'>) =>
  post.status !== 'published' ? post.status : new Date(post.published_at!).getTime() > Date.now() ? 'scheduled' : 'published'
const names = { published: 'Published', scheduled: 'Scheduled', draft: 'Draft', archived: 'Archived' } as const
type State = keyof typeof names

const sorts = {
  updated: ['Last changed', (a: PostRow, b: PostRow) => b.updated_at.localeCompare(a.updated_at)],
  published: ['Publication date', (a: PostRow, b: PostRow) => (b.published_at ?? '').localeCompare(a.published_at ?? '')],
  title: ['Title', (a: PostRow, b: PostRow) => a.title.localeCompare(b.title)],
} as const

export function PostList() {
  const { data: posts, failed, reload } = useLoad('posts', listAllPosts)
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [state, setState] = useState<State | ''>('')
  const [category, setCategory] = useState('')
  const [sort, setSort] = useState<keyof typeof sorts>('updated')
  const [creating, setCreating] = useState(false)
  const [problem, setProblem] = useState('')

  const create = async () => {
    setCreating(true)
    try {
      await navigate(`/admin/blog/posts/${await createPost()}`)
    } catch (error) {
      console.error(error)
      setProblem(explain(error))
      setCreating(false)
    }
  }

  const count = (s: State) => posts?.filter((post) => stateOf(post) === s).length ?? 0
  const categories = [...new Map(posts?.flatMap((post) => post.categories.map((c) => [c.id, c.name] as const)))].sort((a, b) => a[1].localeCompare(b[1]))
  const shown = posts
    ?.filter((post) => (!state || stateOf(post) === state) && (!category || post.categories.some((c) => c.id === category)) && `${post.title} ${post.slug}`.toLowerCase().includes(search.trim().toLowerCase()))
    .sort(sorts[sort][1])

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="admin-title">Posts</h1>
          {posts && (
            <p className="mt-2 text-muted">
              {count('published')} published, {count('draft')} {count('draft') === 1 ? 'draft' : 'drafts'}
              {count('scheduled') > 0 && `, ${count('scheduled')} scheduled`}
              {count('archived') > 0 && `, ${count('archived')} archived`}
            </p>
          )}
        </div>
        <button type="button" className="button button-primary" disabled={creating} onClick={() => void create()}>
          New post
        </button>
      </div>
      {problem && (
        <p role="alert" className="problem mt-4">
          {problem}
        </p>
      )}

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="field">
          Search titles
          <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} />
        </label>
        <label className="field">
          Status
          <select value={state} onChange={(event) => setState(event.target.value as State | '')}>
            <option value="">All</option>
            {Object.entries(names).map(([value, name]) => (
              <option key={value} value={value}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Category
          <select value={category} onChange={(event) => setCategory(event.target.value)}>
            <option value="">All</option>
            {categories.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Sort by
          <select value={sort} onChange={(event) => setSort(event.target.value as keyof typeof sorts)}>
            {Object.entries(sorts).map(([value, [name]]) => (
              <option key={value} value={value}>
                {name}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="mt-8" aria-live="polite">
        {failed ? (
          <p>
            Your posts didn’t load.{' '}
            <button type="button" className="text-link" onClick={reload}>
              Try again
            </button>
          </p>
        ) : !shown ? (
          <p className="text-muted">Loading your posts…</p>
        ) : posts!.length === 0 ? (
          <p>You haven’t written anything yet. Start with New post.</p>
        ) : shown.length === 0 ? (
          <p>No posts match.</p>
        ) : (
          <ul className="divide-y divide-divider border-y border-divider">
            {shown.map((post) => (
              <li key={post.id} data-blade={post.blade} className="relative grid gap-x-6 gap-y-1 py-4 pl-4 hover:bg-surface sm:grid-cols-[1fr_9rem_13rem]">
                <span className="absolute inset-y-4 left-0 w-1 bg-accent" aria-hidden="true" />
                <div className="min-w-0">
                  <Link to={`posts/${post.id}`} className="font-semibold wrap-anywhere after:absolute after:inset-0">
                    {post.title || 'Untitled'}
                  </Link>
                  {post.categories.length > 0 && <p className="text-base text-muted">{post.categories.map((c) => c.name).join(', ')}</p>}
                </div>
                <p className="text-base">
                  {names[stateOf(post)]}
                  {post.post_drafts && <span className="block text-muted">Has unpublished edits</span>}
                </p>
                <p className="text-base text-muted">{post.published_at && post.status === 'published' ? longDate(post.published_at) : `Changed ${longDate(post.updated_at)}`}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  )
}
