import { useCallback, useEffect, useRef, useState } from 'react'
import { useControls, type Keys } from './controls'
import { TurnPhone, useUpright } from './Landscape'
import { Passage } from './Passage'
import { CardChoice, Over, Pause, Replace, type Settings } from './Panels'
import { Speaker } from '../../sound/SoundToggle'
import { playFile, prepare, prepareLater, setAmbience, whenLoaded } from '../../sound/sound'
import { kitWith, realmCard, type Slot } from './rules/realms'
import { canWait, cardFiles, fightFiles, loopsAhead } from './sounds'
import { statCards, statIds, techniqueCards, type Card } from './rules/cards'
import { CARD_EVERY, SKILL_EVERY, SLASH_EVERY, slashLevel } from './rules/growth'
import { looksOf, Sign, techniqueSign } from './Signs'
import { EVOLVES, POOL_CAP } from './rules/pool'
import { ranks } from './rules/combo'
import { musicFor } from './rules/levels'
import { keepBest, saveRun, tapeFor } from './saves'
import { record, rewound, startTape, turnTape, type Deed, type Tape } from './sim/tape'
import { POISE } from './rules/parry'
import { DASH, DOWN, JUMP, LEFT, PARRY, PRIMARY, RIGHT, SECONDARY, SLASH, SPECIAL, UP, type Run } from './sim/types'
import { copiesOf, needsRoom, nextLevel, offer, reroll, startRun, takeCard } from './sim/world'
import type { Motion } from '../../powers/motion'
import type { Hud, Trial } from './view/start'

/** Milliseconds a fight waits for its sounds, before it starts without the last of them. */
const WAITS = 6000

/** Between two levels: the run as it will go on, and what has been done with its cards so far. */
interface Between {
  next: Run
  done: Deed[]
}
type Over = { name: 'none' } | { name: 'paused' } | { name: 'passing' } | ({ name: 'cards'; cards: Card[]; replacing?: Card } & Between) | { name: 'over'; best: boolean; tape: Tape | null }

interface PlayProps {
  first: Run
  motion: Motion
  settings: Settings
  onStruggle: () => void
  onLeave: () => void
}

export function Play({ first, motion, settings, onStruggle, onLeave }: PlayProps) {
  const stage = useRef<HTMLDivElement>(null)
  const trial = useRef<Trial | null>(null)
  const [run, setRun] = useState(first)
  const [firstTape] = useState(() => tapeFor(first))
  // The buttons held so far, written to on every tick
  const tape = useRef<Tape | null>(null)
  const [hud, setHud] = useState<Hud | null>(null)
  const [over, setOver] = useState<Over>({ name: 'none' })
  const [failed, setFailed] = useState(false)
  /** The next level, while the way there is shown. */
  const [passage, setPassage] = useState<{ run: Run; tape: Tape | null } | null>(null)
  const playing = over.name === 'none' && !failed

  const music = hud?.music ?? musicFor(run.level)
  useEffect(() => {
    setAmbience(run.blade, music)
    prepareLater(loopsAhead(run.level))
  }, [run.blade, run.level, music])

  const pause = useCallback(() => setOver((now) => (now.name === 'none' ? { name: 'paused' } : now)), [])
  const { held, touch } = useControls(settings.keys, playing, pause)

  // Held upright, a phone has no room for the fight and its buttons
  const upright = useUpright()
  const [wasUpright, setWasUpright] = useState(upright)
  if (upright !== wasUpright) {
    setWasUpright(upright)
    if (upright) pause()
  }

  const begin = (next: Run, nextTape: Tape | null) => {
    // Saved as it stands at the start of the level, before the fight changes it
    saveRun(next, nextTape)
    tape.current = nextTape
    setRun(next)
    trial.current?.play(next)
  }
  const leave = ({ next, done }: Between) => {
    const ready = structuredClone(next)
    nextLevel(ready)
    prepare(fightFiles(ready))
    const nextTape = tape.current && turnTape(tape.current, done)
    if (motion === 'none') {
      begin(ready, nextTape)
      setOver({ name: 'none' })
      return
    }
    playFile('sprint')
    setPassage({ run: ready, tape: nextTape })
    setOver({ name: 'passing' })
  }
  /** Deals the cards that were earned, one after another, and then starts the next level. */
  const goOn = ({ next, done }: Between) => {
    if (next.cards > 0) {
      const cards = offer(next)
      prepare(cards.flatMap(cardFiles))
      setOver({ name: 'cards', cards, next, done })
    } else leave({ next, done })
  }

  // What the running game calls. Kept current without restarting it
  const calls = useRef({ held, onStruggle, onWon: () => {}, onOver: () => {} })
  useEffect(() => {
    calls.current = {
      held,
      onStruggle,
      // Not in the middle of drawing a frame
      onWon: () => void window.setTimeout(() => goOn({ next: structuredClone(run), done: [] })),
      onOver: () => {
        saveRun(null)
        // Long enough to see the fall
        window.setTimeout(() => setOver({ name: 'over', best: keepBest(run, tape.current), tape: tape.current }), 700)
      },
    }
  })

  const settingsNow = useRef({ motion, muted: settings.muted })
  useEffect(() => {
    let gone = false
    let started: Trial | null = null
    saveRun(first, firstTape)
    tape.current = firstTape && rewound(firstTape)
    // With its sounds, so that none of them is missing from the first blow
    const sounds = Promise.race([whenLoaded(fightFiles(first).filter((name) => !canWait(name))), new Promise((resolve) => window.setTimeout(resolve, WAITS))])
    Promise.all([import('./view/start'), sounds])
      .then(([{ startTrial }]) =>
        gone
          ? null
          : startTrial({
              parent: stage.current!,
              run: first,
              ...settingsNow.current,
              held: () => calls.current.held(),
              onHud: setHud,
              onTick: (buttons) => tape.current && record(tape.current, buttons),
              onWon: () => calls.current.onWon(),
              onOver: () => calls.current.onOver(),
              onStruggle: () => calls.current.onStruggle(),
              onFail: () => setFailed(true),
            }),
      )
      .then((game) => {
        if (gone) game?.stop()
        else trial.current = started = game
      })
      .catch(() => setFailed(true))
    return () => {
      gone = true
      trial.current = null
      started?.stop()
    }
  }, [first, firstTape])

  useEffect(() => {
    settingsNow.current = { motion, muted: settings.muted }
    trial.current?.setMotion(motion)
    trial.current?.mute(settings.muted)
  }, [motion, settings.muted])
  useEffect(() => trial.current?.pause(['paused', 'cards', 'passing'].includes(over.name)), [over.name])

  const take = (card: Card | null, replace = -1) => {
    if (over.name !== 'cards') return
    if (card && needsRoom(over.next, card) && replace < 0) return setOver({ ...over, replacing: card })
    const next = structuredClone(over.next)
    takeCard(next, card, replace < 0 ? undefined : replace)
    if (card) cardFiles(card).some((file) => playFile(file))
    goOn({ next, done: [...over.done, ['card', card ? over.cards.indexOf(card) : -1, replace]] })
  }
  const dealAgain = (at: number) => {
    if (over.name !== 'cards') return
    const next = structuredClone(over.next)
    if (!reroll(next, at)) return
    const cards = offer(next)
    prepare(cardFiles(cards[at]!))
    playFile('train')
    setOver({ name: 'cards', cards, next, done: [...over.done, ['deal', at]] })
  }

  const again = () => {
    const next = startRun(run.blade, newSeed(), run.forged, run.difficulty)
    begin(next, startTape(next))
    setOver({ name: 'none' })
  }

  if (failed)
    return (
      <main className="wrap grid min-h-svh content-center justify-items-start gap-6">
        <h1 className="font-display text-6xl font-extrabold">The game didn’t load</h1>
        <p>Check your connection and try again. The rest of the site still works.</p>
        <button type="button" className="button button-primary" onClick={onLeave}>
          <Sign id="back" />
          Back
        </button>
      </main>
    )

  const rank = hud ? ranks[hud.rank]! : ranks[0]
  return (
    <main className="trial" data-blade={run.blade} aria-label="The Endless Trial">
      <div className="trial-stage">
        <div ref={stage} className="trial-canvas" role="img" aria-label={`Level ${run.level} of the fight`} />
        {!hud && <p className="trial-loading">Loading the trial…</p>}
        {hud && (
          <>
            <div className="trial-hud">
              <div className="trial-health">
                <p key={hud.grade} className="trial-grade">
                  <span className="sr-only">Your level </span>
                  <span>{hud.grade}</span>
                </p>
                <div className="trial-plate">
                  <div className="trial-bar" data-low={hud.hp < hud.maxHp * 0.3}>
                    <progress aria-label="Health" value={hud.hp} max={hud.maxHp} />
                    <span>
                      {hud.hp} / {hud.maxHp}
                    </span>
                  </div>
                  {hud.life ? (
                    <div className="trial-life" data-evo={hud.life.evo} data-open={hud.life.open}>
                      <progress aria-label={`Life pool, stage ${hud.life.evo + 1} of 4`} value={hud.life.pool} max={POOL_CAP} />
                      {EVOLVES.slice(0, 2).map((at, i) => (
                        <i key={at} data-met={hud.life!.evo > i} style={{ left: `${(at / POOL_CAP) * 100}%` }} aria-hidden="true" />
                      ))}
                      <span>{hud.life.pool.toLocaleString('en')}</span>
                    </div>
                  ) : (
                    <progress className="trial-gauge" aria-label="Special gauge" data-full={hud.gauge >= 100} value={hud.gauge} max={100} />
                  )}
                  <progress className="trial-learned" aria-label="Experience" value={hud.learned} max={1} />
                </div>
                <Deck run={run} />
                {hud.poise > 0 && (
                  <div className="trial-poise" data-full={hud.poise === POISE.most || undefined}>
                    <p key={hud.poise}>
                      <span className="sr-only">
                        Parries in a row: {hud.poise} of {POISE.most}
                      </span>
                      {Array.from({ length: POISE.most }, (_, i) => (
                        <i key={i} data-on={i < hud.poise || undefined} aria-hidden="true" />
                      ))}
                    </p>
                    <progress aria-label="Time left of the parry strength" value={hud.poiseLeft} max={1} />
                  </div>
                )}
              </div>
              <div className="trial-tally">
                <p className="trial-level">Level {hud.level}</p>
                <p className="trial-score">
                  <span className="sr-only">Score </span>
                  {hud.score.toLocaleString('en')}
                </p>
              </div>
              <button
                type="button"
                className="trial-pause"
                aria-label={`Sound: ${settings.muted ? 'off' : 'on'}`}
                onClick={(event) => {
                  settings.onMuted(!settings.muted)
                  // Or the fight's own keys would press it again
                  event.currentTarget.blur()
                }}
              >
                <Speaker on={!settings.muted} />
              </button>
              <button type="button" className="trial-pause" onClick={pause} aria-label="Pause">
                <svg viewBox="0 0 20 20" aria-hidden="true">
                  <path d="M5 3h3.5v14H5zM11.5 3H15v14h-3.5z" fill="currentColor" />
                </svg>
              </button>
            </div>
            {hud.boss && !hud.intro && (
              <div className="trial-boss" data-sealed={hud.boss.sealed} data-big={hud.boss.big}>
                <p>{hud.boss.name}</p>
                <progress aria-label={`${hud.boss.name}’s health`} value={hud.boss.share} max={1} />
                {hud.boss.sealed && <p className="trial-sealed">Protected. Break what it’s tied to.</p>}
              </div>
            )}
            {hud.combo > 2 && (
              <div className="trial-combo" data-rank={rank.name}>
                <p key={rank.name} className="trial-rank">
                  <span className="sr-only">Combo rank </span>
                  {rank.name}
                </p>
                <p className="trial-hits">
                  <strong key={hud.combo}>{hud.combo}</strong> hits
                </p>
                <p className="trial-times">Score ×{Number(hud.times.toFixed(2))}</p>
                <progress aria-label="Time left to land the next hit" value={hud.comboLeft} max={1} />
              </div>
            )}
            {hud.lost > 0 && hud.combo <= 2 && (
              <p key={`lost ${hud.lost}`} className="trial-lost">
                Combo lost
              </p>
            )}
            {hud.grown > 0 && (
              <p key={`grown ${hud.grown}`} className="trial-grown">
                Level up
                {hud.grade % SLASH_EVERY === 0 && slashLevel(hud.grade) > slashLevel(hud.grade - 1) && <span>Normal attack stronger</span>}
                {(hud.grade - 1) % SKILL_EVERY === 0 && <span>Techniques stronger</span>}
                {hud.grade % CARD_EVERY === 0 && <span>A card is waiting</span>}
              </p>
            )}
            {hud.intro && (
              <div
                className="trial-scene"
                data-special={hud.intro.special}
                onPointerDown={() => touch(SLASH, true)}
                onPointerUp={() => touch(SLASH, false)}
                onPointerCancel={() => touch(SLASH, false)}
              >
                {hud.intro.shown && (
                  <p className="trial-title">
                    <span>{hud.intro.title}</span> {hud.intro.name}
                  </p>
                )}
                <p className="trial-skip">
                  <span className="trial-by-key">Slash or jump to skip</span>
                  <span className="trial-by-touch">Tap to skip</span>
                </p>
              </div>
            )}
            {hud.realm && (
              <p key={hud.realm} className="trial-realm">
                <span>Awakened</span> {hud.realm}
              </p>
            )}
            {hud.phase === 'open' && (
              <p className="trial-go">
                Go right <Sign id="dash" />
              </p>
            )}
          </>
        )}
      </div>
      <Buttons run={run} level={run.skills[0]} slash={slashLevel(hud?.grade ?? run.grade)} hud={hud} keys={settings.keys} touch={touch} />

      {upright && ['none', 'paused'].includes(over.name) ? (
        <TurnPhone onLeave={onLeave} />
      ) : (
        over.name === 'paused' && <Pause run={run} settings={settings} onResume={() => setOver({ name: 'none' })} onQuit={onLeave} />
      )}
      {over.name === 'cards' &&
        (over.replacing ? (
          <Replace key="replace" run={over.next} card={over.replacing} onReplace={(at) => take(over.replacing!, at)} onBack={() => setOver({ ...over, replacing: undefined })} />
        ) : (
          <CardChoice key={`cards ${over.next.cards}`} run={over.next} cards={over.cards} onTake={take} onReroll={dealAgain} />
        ))}
      {passage && (
        <Passage
          key={passage.run.level}
          level={passage.run.level}
          blade={passage.run.blade}
          motion={motion}
          onCovered={() => begin(passage.run, passage.tape)}
          onOpening={() => setOver({ name: 'none' })}
          onDone={() => setPassage(null)}
        />
      )}
      {over.name === 'over' && <Over run={run} best={over.best} tape={over.tape} onAgain={again} onLeave={onLeave} />}
    </main>
  )
}

export const newSeed = () => crypto.getRandomValues(new Int32Array(1))[0]!

type Touch = (button: number, down: boolean) => void

/** What the run has gathered so far, as a row of small signs. */
function Deck({ run }: { run: Run }) {
  const held: { card: Card; name: string; copies: number }[] = [
    ...run.realms.map((id) => ({ card: { type: 'realm' as const, id }, name: realmCard(id).name, copies: 1 })),
    ...run.techniques.map((id) => ({ card: { type: 'technique' as const, id }, name: techniqueCards[id].name, copies: copiesOf(run, id) })),
    ...statIds.filter((id) => run.stats[id] > 0).map((id) => ({ card: { type: 'stat' as const, id }, name: statCards[id].name, copies: run.stats[id] })),
  ]
  if (held.length === 0) return null
  return (
    <ul className="trial-deck" aria-label="Your cards">
      {held.map(({ card, name, copies }) => (
        <li key={card.id} data-type={card.type} data-tone={looksOf(card).tone}>
          <Sign id={looksOf(card).sign} />
          <span className="sr-only">{name}</span>
          {copies > 1 && <b>{copies}</b>}
        </li>
      ))}
    </ul>
  )
}

/** On the small round buttons, only what comes after the colon of a longer name is shown. */
function SkillName({ name }: { name: string }) {
  const [first, rest] = name.split(': ')
  return (
    <span>
      {rest ? <span className="trial-skill-of">{first}: </span> : first}
      {rest}
    </span>
  )
}

/** The techniques with their cooldowns, which are also the buttons on touch screens. */
function Buttons({ run, level, slash, hud, keys, touch }: { run: Run; level: number; slash: number; hud: Hud | null; keys: Keys; touch: Touch }) {
  const hold = (button: number) => ({
    onPointerDown: (event: React.PointerEvent<HTMLElement>) => {
      event.currentTarget.setPointerCapture(event.pointerId)
      event.currentTarget.dataset.down = ''
      touch(button, true)
    },
    onPointerUp: (event: React.PointerEvent<HTMLElement>) => {
      delete event.currentTarget.dataset.down
      touch(button, false)
    },
    onPointerCancel: (event: React.PointerEvent<HTMLElement>) => {
      delete event.currentTarget.dataset.down
      touch(button, false)
    },
    onContextMenu: (event: React.MouseEvent) => event.preventDefault(),
  })
  // One pad for every direction, so a thumb can slide from one to the next
  const steer = (event: React.PointerEvent<HTMLElement>) => {
    const pad = event.currentTarget
    if (event.type === 'pointerdown') pad.setPointerCapture(event.pointerId)
    else if (!pad.hasPointerCapture(event.pointerId)) return
    const { left, top, width, height } = pad.getBoundingClientRect()
    const [x, y] = [(event.clientX - left) / width - 0.5, (event.clientY - top) / height - 0.5]
    const far = Math.hypot(x, y)
    // Diagonals count as both, a little more readily sideways
    const across = far > 0.1 && Math.abs(x) > far * 0.38 ? Math.sign(x) : 0
    const along = far > 0.1 && Math.abs(y) > far * 0.5 ? Math.sign(y) : 0
    for (const [button, on, name] of [[LEFT, across < 0, 'left'], [RIGHT, across > 0, 'right'], [UP, along < 0, 'up'], [DOWN, along > 0, 'down']] as const) {
      touch(button, on)
      pad.toggleAttribute(`data-${name}`, on)
    }
  }
  const letGo = (event: React.PointerEvent<HTMLElement>) => {
    for (const name of ['left', 'right', 'up', 'down']) event.currentTarget.removeAttribute(`data-${name}`)
    touch(LEFT | RIGHT | UP | DOWN, false)
  }
  const left = [hud?.cooldowns[0] ?? 0, hud?.cooldowns[1] ?? 0, hud?.life ? (hud.life.pool > 0 ? 0 : 1) : 1 - (hud?.gauge ?? 0) / 100]
  const open = hud?.life?.open
  return (
    <div className="trial-controls">
      <div className="trial-pad" aria-hidden="true" onPointerDown={steer} onPointerMove={steer} onPointerUp={letGo} onPointerCancel={letGo} onContextMenu={(event) => event.preventDefault()}>
        <svg viewBox="0 0 120 120">
          {(['up', 'right', 'down', 'left'] as const).map((way, i) => (
            <g key={way} className={`trial-way trial-way-${way}`} transform={`rotate(${i * 90} 60 60)`}>
              <path d="M46 8 h28 v30 l-14 14 l-14 -14z" />
              <path d="M52 26 L60 17 L68 26" />
            </g>
          ))}
        </svg>
      </div>
      <ul className="trial-skills">
        {kitWith(run.blade, run.realms).abilities.map((ability, i) => {
          const [key, button] = ([[keys.primary, PRIMARY], [keys.secondary, SECONDARY], [keys.special, SPECIAL]] as const)[i]!
          const ready = left[i]! <= 0
          return (
            <li key={ability.name}>
              <button type="button" tabIndex={-1} className="trial-skill" data-ready={ready} data-realm={ability.realm} data-slot={i} data-open={(i === 2 && open) || undefined} style={{ '--full': 1 - left[i]! } as React.CSSProperties} {...hold(button)}>
                <progress aria-hidden="true" value={1 - left[i]!} max={1} />
                <kbd>{key.label}</kbd>
                <Sign id={techniqueSign(run.blade, i as Slot)} />
                <SkillName name={ability.name} />
                {level > 1 && (
                  <b>
                    <span className="sr-only">level </span>
                    {level}
                  </b>
                )}
                {ability.realm && <span className="sr-only">, Awakened</span>}
                {i === 2 && open && <small>Open</small>}
                <span className="sr-only">{ready ? ' ready' : ' not ready'}</span>
              </button>
            </li>
          )
        })}
        {/* On touch screens it is the largest of the round ones instead */}
        <li className="trial-plain">
          <button type="button" tabIndex={-1} className="trial-skill" data-ready="true" {...hold(SLASH)}>
            <progress aria-hidden="true" value={hud?.charge ?? 0} max={1} />
            <kbd>{keys.slash.label}</kbd>
            <Sign id="slash" />
            <span>Slash</span>
            {slash > 0 && (
              <b>
                <span className="sr-only">level </span>
                {slash}
              </b>
            )}
          </button>
        </li>
      </ul>
      <div className="trial-acts" aria-hidden="true">
        <button type="button" tabIndex={-1} data-act="parry" {...hold(PARRY)}><Sign id="parry" />Parry</button>
        <button type="button" tabIndex={-1} data-act="dash" {...hold(DASH)}><Sign id="dash" />Dash</button>
        <button type="button" tabIndex={-1} data-act="jump" {...hold(JUMP)}><Sign id="jump" />Jump</button>
        <button type="button" tabIndex={-1} data-act="slash" {...hold(SLASH)}><Sign id="slash" />Slash{slash > 0 && <b>{slash}</b>}</button>
      </div>
    </div>
  )
}
