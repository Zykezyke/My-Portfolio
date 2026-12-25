import { useState, type ReactNode } from 'react'
import { NameForm } from '../../components/NameForm'
import { bladeNames } from '../../content/sections'
import { useLoad } from '../../hooks/useLoad'
import { usePlayer } from '../../hooks/usePlayer'
import { loadPlayer } from '../../lib/player'
import { boardEnabled, loadBoard, postRun, tooLong, unreachable, type Places } from './scores'
import { markPosted, type Best } from './saves'
import { categories, type Category } from './sim/results'
import type { Tape } from './sim/tape'
import { Sign, type SignId } from './Signs'

const lists: Record<Category, string> = { score: 'Highest score', cleared: 'Levels cleared', beaten: 'Enemies defeated', bosses: 'Bosses defeated', combo: 'Longest combo', damage: 'Most damage' }
const signs: Record<Category, SignId> = { score: 'score', cleared: 'realm', beaten: 'slash', bosses: 'foe', combo: 'card-unbroken', damage: 'damage' }

const places = new Intl.PluralRules('en', { type: 'ordinal' })
const endings: Record<string, string> = { one: 'st', two: 'nd', few: 'rd', other: 'th' }
const place = (n: number) => `${n.toLocaleString('en')}${endings[places.select(n)]}`

type Result = { places: Places } | { problem: string; again: boolean }

/** Puts a finished run on the leaderboard, under the username from The Forge. Those without one pick it here. */
export function PostScore({ tape, onPosted }: { tape: Tape; onPosted?: () => void }) {
  const { player, lost, claim } = usePlayer()
  const [gone, setGone] = useState<string>()
  const [state, setState] = useState<'ready' | 'sending' | Result>(() => (tooLong(tape) ? { problem: 'This run is too long for the leaderboard to check.', again: false } : 'ready'))

  const send = async (): Promise<Result | 'ready'> => {
    const before = loadPlayer()
    if (!before) return 'ready'
    // Picked while the server couldn't be asked, so it may not be theirs yet
    if (!before.claimed) {
      const answer = await claim(before.name)
      if (answer === 'too-many') return { problem: 'That’s a lot of tries. Wait an hour, then try again.', again: true }
      if (answer !== 'ok') {
        setGone(before.name)
        return 'ready'
      }
    }
    const mine = loadPlayer()
    return mine?.claimed ? postRun(mine, tape) : unreachable
  }
  const post = async () => {
    setState('sending')
    const result = await send()
    if (typeof result === 'object' && 'places' in result) {
      markPosted(tape)
      onPosted?.()
    }
    setState(result)
  }

  const sending = state === 'sending'
  const result = typeof state === 'object' ? state : null
  return (
    <div className="trial-post">
      <div role="status">
        {sending && 'Checking your run…'}
        {result && 'places' in result && (
          <>
            <p>
              Posted. Where <strong>{player?.name}</strong> stands on the leaderboard:
            </p>
            <dl className="trial-places">
              {categories.map(
                (id) =>
                  result.places[id] && (
                    <div key={id}>
                      <dt>{lists[id]}</dt>
                      <dd>{place(result.places[id])}</dd>
                    </div>
                  ),
              )}
            </dl>
          </>
        )}
        {result && 'problem' in result && result.problem}
      </div>
      {(!result || ('again' in result && result.again)) && (
        <>
          {player ? (
            <>
              <p>
                Post this run as <strong>{player.name}</strong>
              </p>
              <button type="button" className="button mt-3" disabled={sending} onClick={() => void post()}>
                <Sign id="post" />
                {result ? 'Try again' : 'Post to the leaderboard'}
              </button>
            </>
          ) : (
            <NameForm claim={claim} onNamed={() => void post()} sign={<Sign id="post" />} action="Post to the leaderboard" lost={gone ?? lost} />
          )}
          <details className="mt-3 text-sm text-muted">
            <summary>What gets stored</summary>
            <p className="mt-2">
              Your browser sends your username and the buttons you held, and the server replays the fight to work out how you did. Each list on the leaderboard keeps your best result: username, blade, number, date and the fight’s random seed. There is no
              account and no email. Cloudflare checks that you’re not a bot first. To stop floods of posts, a scrambled form of your IP address is kept too, and removed once it is over a day old and someone else posts.
            </p>
          </details>
        </>
      )}
    </div>
  )
}

/** The ten best at each thing, or a note while the site has no database to keep them in. */
export function Leaderboard({ version, best, children }: { version: number; best: Best | null; children?: ReactNode }) {
  return (
    <section id="leaderboard" aria-labelledby="board-title" className="wrap scroll-mt-16 pt-16">
      <h2 id="board-title" className="trial-heading">
        Leaderboard
      </h2>
      {boardEnabled ? (
        <Rows version={version} />
      ) : (
        <p className="mt-4 max-w-[60ch]">
          The shared leaderboard isn’t open yet. Your runs are kept in this browser{best ? ', and the best one can be posted when it opens' : ''}.
        </p>
      )}
      {best && (
        <p className="mt-4">
          Your best: <strong>{best.score.toLocaleString('en')}</strong> points, level {best.level}, with {bladeNames[best.blade]}.
        </p>
      )}
      {children}
    </section>
  )
}

function Rows({ version }: { version: number }) {
  const [list, setList] = useState<Category>('score')
  const { data, failed, reload } = useLoad(`board ${list} ${version}`, () => loadBoard(list))
  return (
    <>
      <ul className="mt-5 flex flex-wrap gap-2" aria-label="Lists">
        {categories.map((id) => (
          <li key={id}>
            <button type="button" className="button chip" aria-pressed={id === list} onClick={() => setList(id)}>
              <Sign id={signs[id]} />
              {lists[id]}
            </button>
          </li>
        ))}
      </ul>
      {failed ? (
        <div className="mt-4 grid justify-items-start gap-4">
          <p role="alert">The leaderboard can’t be reached right now. The game works without it, and your best run stays in this browser.</p>
          <button type="button" className="button" onClick={reload}>
            <Sign id="again" />
            Try again
          </button>
        </div>
      ) : !data ? (
        <p role="status" className="mt-4 text-muted">
          Loading the leaderboard…
        </p>
      ) : data.length === 0 ? (
        <p className="mt-4">Nobody is on this list yet. You could be first.</p>
      ) : (
        <table className="trial-board">
          <thead>
            <tr>
              {['Place', 'Username', 'Blade', lists[list]].map((head) => (
                <th key={head} scope="col">
                  {head}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.map(({ id, name, blade, value }, i) => (
              <tr key={id}>
                <td>{i + 1}</td>
                <th scope="row">{name}</th>
                <td>{bladeNames[blade]}</td>
                <td>{value.toLocaleString('en')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="mt-4 max-w-[60ch] text-sm text-muted">Everyone is on each list once, with their best. Every posted run is replayed on the server before it counts. That stops made-up scores, but not a program that plays the game for someone.</p>
    </>
  )
}
