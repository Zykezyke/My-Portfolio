import { useState } from 'react'
import { bladeNames } from '../../content/sections'
import { useLoad } from '../../hooks/useLoad'
import { loadBoard, postRun, tooLong } from './scores'
import { newName } from './rules/names'
import { loadName, markPosted, saveName } from './saves'
import type { Tape } from './sim/tape'

const places = new Intl.PluralRules('en', { type: 'ordinal' })
const endings: Record<string, string> = { one: 'st', two: 'nd', few: 'rd', other: 'th' }
const place = (n: number) => `${n.toLocaleString('en')}${endings[places.select(n)]}`

/** Puts a finished run on the leaderboard, under a name made of two of the game's words. */
export function PostScore({ tape, onPosted }: { tape: Tape; onPosted?: () => void }) {
  const [name, setName] = useState(() => loadName() ?? newName())
  const [state, setState] = useState<'ready' | 'sending' | { rank: number } | { problem: string; again: boolean }>(() =>
    tooLong(tape) ? { problem: 'This run is too long for the leaderboard to check.', again: false } : 'ready',
  )
  const post = async () => {
    setState('sending')
    const result = await postRun(name, tape)
    if ('rank' in result) {
      saveName(name)
      markPosted(tape)
      onPosted?.()
    }
    setState(result)
  }

  const sending = state === 'sending'
  const result = typeof state === 'object' ? state : null
  return (
    <div className="trial-post">
      <p role="status">
        {sending && 'Checking your run…'}
        {result && 'rank' in result && (
          <>
            Posted. <strong>{name}</strong> is {place(result.rank)} on the leaderboard.
          </>
        )}
        {result && 'problem' in result && result.problem}
      </p>
      {(!result || ('again' in result && result.again)) && (
        <>
          <p>
            Post this run as <strong>{name}</strong>
          </p>
          <div className="mt-3 flex flex-wrap gap-3">
            <button type="button" className="button" disabled={sending} onClick={() => void post()}>
              {result ? 'Try again' : 'Post to the leaderboard'}
            </button>
            <button type="button" className="button" disabled={sending} onClick={() => setName(newName())}>
              Another name
            </button>
          </div>
          <details className="mt-3 text-sm text-muted">
            <summary>What gets stored</summary>
            <p className="mt-2">
              Your browser sends that name and the buttons you held, and the server replays the fight to work out the score. The leaderboard keeps the name, blade, level, score, date and the fight’s random seed. There is no account and no
              email. To stop floods of posts, a scrambled form of your IP address is kept too, and removed once it is over a day old and someone else posts.
            </p>
          </details>
        </>
      )}
    </div>
  )
}

/** The ten best runs. */
export function Leaderboard({ version }: { version: number }) {
  const { data, failed, reload } = useLoad(`board ${version}`, loadBoard)
  return (
    <section aria-labelledby="board-title" className="wrap pb-16">
      <h2 id="board-title" className="trial-heading">
        Leaderboard
      </h2>
      {failed ? (
        <div className="mt-4 grid justify-items-start gap-4">
          <p role="alert">The leaderboard can’t be reached right now. The game works without it, and your best run stays in this browser.</p>
          <button type="button" className="button" onClick={reload}>
            Try again
          </button>
        </div>
      ) : !data ? (
        <p role="status" className="mt-4 text-muted">
          Loading the leaderboard…
        </p>
      ) : data.length === 0 ? (
        <p className="mt-4">Nobody has posted a run yet. Yours could be first.</p>
      ) : (
        <table className="trial-board">
          <thead>
            <tr>
              {['Place', 'Name', 'Blade', 'Level', 'Score'].map((head) => (
                <th key={head} scope="col">
                  {head}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.map(({ id, name, blade, level, score }, i) => (
              <tr key={id}>
                <td>{i + 1}</td>
                <th scope="row">{name}</th>
                <td>{bladeNames[blade]}</td>
                <td>{level}</td>
                <td>{score.toLocaleString('en')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="mt-4 max-w-[60ch] text-sm text-muted">Every posted run is replayed on the server before it counts. That stops made-up scores, but not a program that plays the game for someone.</p>
    </section>
  )
}
