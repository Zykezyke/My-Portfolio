import { useState, type FormEvent } from 'react'
import { useLoad } from '../../hooks/useLoad'
import { slugify } from '../../lib/validation/slug'
import { addLabel, deleteLabel, explain, listLabelRows, renameLabel, type LabelRow, type LabelTable } from './api'
import { Confirm, Dialog } from './Dialog'

const lists = [
  ['categories', 'Categories', 'category', 'Broad subjects. Visitors can filter the blog by them.'],
  ['sections', 'Sections', 'section', 'Collections of posts that belong together, such as a series.'],
  ['tags', 'Tags', 'tag', 'Small details that link related posts.'],
] as const

function LabelForm({ start = '', action, onSave }: { start?: string; action: string; onSave: (name: string, slug: string) => Promise<void> }) {
  const [problem, setProblem] = useState('')
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    const name = String(new FormData(form).get('name')).trim()
    const slug = slugify(name)
    if (!slug) return setProblem('Use at least one letter or number.')
    try {
      await onSave(name, slug)
      setProblem('')
      form.reset()
    } catch (error) {
      console.error(error)
      setProblem(explain(error))
    }
  }
  return (
    <form onSubmit={(event) => void submit(event)} className="mt-4">
      <div className="flex items-end gap-3">
        <label className="field grow">
          Name
          <input name="name" defaultValue={start} maxLength={60} required autoComplete="off" />
        </label>
        <button type="submit" className="button">
          {action}
        </button>
      </div>
      {problem && (
        <p role="alert" className="problem mt-2">
          {problem}
        </p>
      )}
    </form>
  )
}

function LabelList({ table, title, one, about }: { table: LabelTable; title: string; one: string; about: string }) {
  const { data, failed, reload } = useLoad(table, () => listLabelRows(table))
  const [renaming, setRenaming] = useState<LabelRow | null>(null)
  const [deleting, setDeleting] = useState<LabelRow | null>(null)
  const uses = (n: number) => (n === 1 ? '1 post' : `${n} posts`)
  return (
    <section aria-labelledby={table}>
      <h2 id={table} className="text-3xl leading-none">
        {title}
      </h2>
      <p className="mt-2 text-base text-muted">{about}</p>
      <LabelForm
        action={`Add ${one}`}
        onSave={async (name, slug) => {
          await addLabel(table, name, slug)
          reload()
        }}
      />
      {failed && (
        <button type="button" className="button mt-4" onClick={reload}>
          Couldn’t load. Try again
        </button>
      )}
      <ul className="mt-6 divide-y divide-divider">
        {data?.map((label) => (
          <li key={label.id} className="flex flex-wrap items-center gap-x-5 py-1">
            <span className="grow wrap-anywhere">
              {label.name} <span className="text-base text-muted">{uses(label.uses)}</span>
            </span>
            <button type="button" className="text-link min-h-11 text-base" aria-label={`Rename ${label.name}`} onClick={() => setRenaming(label)}>
              Rename
            </button>
            <button type="button" className="text-link min-h-11 text-base" aria-label={`Delete ${label.name}`} onClick={() => setDeleting(label)}>
              Delete
            </button>
          </li>
        ))}
      </ul>
      {renaming && (
        <Dialog title={`Rename ${renaming.name}`} onClose={() => setRenaming(null)}>
          <LabelForm
            start={renaming.name}
            action="Rename"
            onSave={async (name, slug) => {
              await renameLabel(table, renaming.id, name, slug)
              setRenaming(null)
              reload()
            }}
          />
          <button type="button" className="button mt-4" onClick={() => setRenaming(null)}>
            Cancel
          </button>
        </Dialog>
      )}
      {deleting && (
        <Confirm
          title={`Delete ${deleting.name}?`}
          action={`Delete ${one}`}
          onClose={() => setDeleting(null)}
          onConfirm={async () => {
            await deleteLabel(table, deleting.id)
            reload()
          }}
        >
          <p>{deleting.uses ? `It comes off ${uses(deleting.uses)}. The posts themselves stay.` : 'No posts use it.'}</p>
        </Confirm>
      )}
    </section>
  )
}

export function Organize() {
  return (
    <>
      <h1 className="admin-title">Organize</h1>
      <div className="mt-8 grid gap-12 lg:grid-cols-3">
        {lists.map(([table, title, one, about]) => (
          <LabelList key={table} table={table} title={title} one={one} about={about} />
        ))}
      </div>
    </>
  )
}
