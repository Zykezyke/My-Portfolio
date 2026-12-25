import { useId, useRef, useState, type ReactNode } from 'react'
import type { Claim } from '../lib/player'

const problems: Record<Exclude<Claim, 'ok'>, string> = {
  taken: 'That username is taken. Try another one.',
  invalid: 'Use 3 to 16 letters, numbers or underscores, starting with a letter, and keep it friendly.',
  'too-many': 'That’s a lot of tries. Wait an hour, then try again.',
}

interface NameFormProps {
  claim: (name: string) => Promise<Claim>
  /** Runs once the name is theirs. */
  onNamed: () => void
  /** What the button says. */
  action: string
  /** An icon before what the button says. */
  sign?: ReactNode
  /** A name they had, but that someone else claimed first. */
  lost?: string
  /** More buttons beside the first. */
  children?: ReactNode
}

/** Asks for the username that The Forge and the game share. */
export function NameForm({ claim, onNamed, action, sign, lost, children }: NameFormProps) {
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  const [name, setName] = useState('')
  const [problem, setProblem] = useState('')
  const [asking, setAsking] = useState(false)
  const shown = problem || (lost && `Someone else claimed ${lost} first. Pick a new username.`)

  const submit = async () => {
    setAsking(true)
    const answer = await claim(name.trim())
    setAsking(false)
    if (answer === 'ok') return onNamed()
    setProblem(problems[answer])
    input.current?.focus()
  }

  return (
    <form
      className="name-form"
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        if (!asking) void submit()
      }}
    >
      <label htmlFor={id} className="font-semibold">
        Pick a username
      </label>
      <input
        ref={input}
        id={id}
        type="text"
        maxLength={16}
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        value={name}
        aria-invalid={Boolean(shown)}
        aria-describedby={`${id}-problem ${id}-hint`}
        onChange={(event) => {
          setName(event.target.value)
          setProblem('')
        }}
      />
      <p id={`${id}-problem`} role="alert" className="name-problem">
        {shown}
      </p>
      <p id={`${id}-hint`} className="text-base text-muted">
        It’s shown on the game’s leaderboard, so don’t use your real name. You keep it until you clear this site’s data, and it can’t be changed before that.
      </p>
      <div className="mt-6 flex flex-wrap gap-4">
        <button type="submit" className="button button-primary" aria-disabled={asking}>
          {!asking && sign}
          {asking ? 'Checking…' : action}
        </button>
        {children}
      </div>
    </form>
  )
}
