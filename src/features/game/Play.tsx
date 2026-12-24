import { useCallback, useEffect, useRef, useState } from 'react'
import { useControls, type Keys } from './controls'
import { CardChoice, Over, Pause, Replace, type Settings } from './Panels'
import type { Kit } from './rules/blades'
import { Speaker } from '../../sound/SoundToggle'
import { playFile, prepare } from '../../sound/sound'
import { kitWith } from './rules/realms'
import { cardFiles, fightFiles } from './sounds'
import { MAX_TECHNIQUES, type Card } from './rules/cards'
import { bossFor } from './rules/levels'
import { keepBest, saveRun, tapeFor } from './saves'
import { record, rewound, startTape, turnTape, type Tape } from './sim/tape'
import { DASH, JUMP, LEFT, PARRY, PRIMARY, RIGHT, SECONDARY, SLASH, SPECIAL, type Run } from './sim/types'
import { nextLevel, offer, startRun } from './sim/world'
import type { Motion } from '../../powers/motion'
import type { Hud, Trial } from './view/start'

type Over = { name: 'none' } | { name: 'paused' } | { name: 'cards'; cards: Card[]; replacing?: Card } | { name: 'over'; best: boolean; tape: Tape | null }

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
  const playing = over.name === 'none' && !failed
  const kit = kitWith(run.blade, run.realms)

  const pause = useCallback(() => setOver((now) => (now.name === 'none' ? { name: 'paused' } : now)), [])
  const { held, touch } = useControls(settings.keys, playing, pause)

  // What the running game calls. Kept current without restarting it
  const calls = useRef({ held, onStruggle, onWon: () => {}, onOver: () => {} })
  useEffect(() => {
    calls.current = {
      held,
      onStruggle,
      onWon: () => {
        const cards = offer(run)
        prepare(cards.flatMap(cardFiles))
        setOver({ name: 'cards', cards })
      },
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
    import('./view/start')
      .then(({ startTrial }) =>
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
  useEffect(() => trial.current?.pause(over.name === 'paused' || over.name === 'cards'), [over.name])

  const begin = (next: Run, nextTape: Tape | null) => {
    // Saved as it stands at the start of the level, before the fight changes it
    saveRun(next, nextTape)
    tape.current = nextTape
    setRun(next)
    setOver({ name: 'none' })
    trial.current?.play(next)
  }
  const take = (card: Card | null, replace?: number) => {
    if (card?.type === 'technique' && run.techniques.length >= MAX_TECHNIQUES && replace === undefined) {
      setOver((now) => (now.name === 'cards' ? { ...now, replacing: card } : now))
      return
    }
    const next = structuredClone(run)
    nextLevel(next, card, replace)
    if (card) cardFiles(card).some((file) => playFile(file))
    prepare(fightFiles(next))
    const pick = over.name === 'cards' && card ? over.cards.indexOf(card) : -1
    begin(next, tape.current && turnTape(tape.current, pick, replace))
  }

  const again = () => {
    const next = startRun(run.blade, newSeed(), run.forged)
    begin(next, startTape(next))
  }

  if (failed)
    return (
      <main className="wrap grid min-h-svh content-center justify-items-start gap-6">
        <h1 className="font-display text-6xl font-extrabold">The game didn’t load</h1>
        <p>Check your connection and try again. The rest of the site still works.</p>
        <button type="button" className="button button-primary" onClick={onLeave}>
          Back
        </button>
      </main>
    )

  const boss = bossFor(run.level) !== null
  return (
    <main className="trial" data-blade={run.blade} aria-label="The Endless Trial">
      <div className="trial-stage">
        <div ref={stage} className="trial-canvas" role="img" aria-label={`Level ${run.level} of the fight`} />
        {!hud && <p className="trial-loading">Loading the trial…</p>}
        {hud && (
          <>
            <div className="trial-hud">
              <div className="trial-health">
                <div className="trial-bar" data-low={hud.hp < hud.maxHp * 0.3}>
                  <progress aria-label="Health" value={hud.hp} max={hud.maxHp} />
                  <span>
                    {hud.hp} / {hud.maxHp}
                  </span>
                </div>
                <progress className="trial-gauge" aria-label="Special gauge" data-full={hud.gauge >= 100} value={hud.gauge} max={100} />
              </div>
              <p className="trial-level">Level {hud.level}</p>
              <p className="trial-score">
                <span className="sr-only">Score </span>
                {hud.score.toLocaleString('en')}
              </p>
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
            {boss && hud.boss && (
              <div className="trial-boss">
                <p>{hud.boss.name}</p>
                <progress aria-label={`${hud.boss.name}’s health`} value={hud.boss.share} max={1} />
              </div>
            )}
            {hud.combo > 2 && (
              <p className="trial-combo">
                {hud.combo} <span>hits</span>
              </p>
            )}
            {hud.realm && (
              <p key={hud.realm} className="trial-realm">
                <span>True Realm</span> {hud.realm}
              </p>
            )}
            {hud.phase === 'open' && <p className="trial-go">Go right</p>}
          </>
        )}
      </div>
      <Buttons kit={kit} hud={hud} keys={settings.keys} touch={touch} />

      {over.name === 'paused' && <Pause run={run} settings={settings} onResume={() => setOver({ name: 'none' })} onQuit={onLeave} />}
      {over.name === 'cards' &&
        (over.replacing ? (
          <Replace key="replace" run={run} card={over.replacing} onReplace={(at) => take(over.replacing!, at)} onBack={() => setOver({ name: 'cards', cards: over.cards })} />
        ) : (
          <CardChoice key="cards" run={run} cards={over.cards} onTake={take} />
        ))}
      {over.name === 'over' && <Over run={run} best={over.best} tape={over.tape} onAgain={again} onLeave={onLeave} />}
    </main>
  )
}

export const newSeed = () => crypto.getRandomValues(new Int32Array(1))[0]!

type Touch = (button: number, down: boolean) => void

/** The techniques with their cooldowns, which are also the buttons on touch screens. */
function Buttons({ kit, hud, keys, touch }: { kit: Kit; hud: Hud | null; keys: Keys; touch: Touch }) {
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
  // One pad for both directions, so a thumb can slide from one to the other
  const steer = (event: React.PointerEvent<HTMLElement>) => {
    if (event.type === 'pointerdown') event.currentTarget.setPointerCapture(event.pointerId)
    else if (!event.currentTarget.hasPointerCapture(event.pointerId)) return
    const { left, width } = event.currentTarget.getBoundingClientRect()
    const right = event.clientX > left + width / 2
    event.currentTarget.dataset.way = right ? 'right' : 'left'
    touch(LEFT, !right)
    touch(RIGHT, right)
  }
  const letGo = (event: React.PointerEvent<HTMLElement>) => {
    delete event.currentTarget.dataset.way
    touch(LEFT | RIGHT, false)
  }
  const left = [hud?.cooldowns[0] ?? 0, hud?.cooldowns[1] ?? 0, 1 - (hud?.gauge ?? 0) / 100]
  return (
    <div className="trial-controls">
      <div className="trial-pad" aria-hidden="true" onPointerDown={steer} onPointerMove={steer} onPointerUp={letGo} onPointerCancel={letGo} onContextMenu={(event) => event.preventDefault()}>
        <svg viewBox="0 0 120 60">
          <path d="M34 16 L18 30 L34 44 M86 16 L102 30 L86 44" fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
      <ul className="trial-skills">
        {kit.abilities.map((ability, i) => {
          const [key, button] = ([[keys.primary, PRIMARY], [keys.secondary, SECONDARY], [keys.special, SPECIAL]] as const)[i]!
          const ready = left[i]! <= 0
          return (
            <li key={ability.name}>
              <button type="button" tabIndex={-1} className="trial-skill" data-ready={ready} data-realm={ability.realm} {...hold(button)}>
                <progress aria-hidden="true" value={1 - left[i]!} max={1} />
                <kbd>{key.label}</kbd>
                <span>{ability.name}</span>
                {ability.realm && <span className="sr-only">, True Realm</span>}
                <span className="sr-only">{ready ? ' ready' : ' not ready'}</span>
              </button>
            </li>
          )
        })}
      </ul>
      <div className="trial-acts" aria-hidden="true">
        <button type="button" tabIndex={-1} {...hold(PARRY)}>Parry</button>
        <button type="button" tabIndex={-1} {...hold(DASH)}>Dash</button>
        <button type="button" tabIndex={-1} {...hold(JUMP)}>Jump</button>
        <button type="button" tabIndex={-1} className="trial-slash" {...hold(SLASH)}>Slash</button>
      </div>
    </div>
  )
}
