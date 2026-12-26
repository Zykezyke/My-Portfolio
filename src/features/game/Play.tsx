import { useCallback, useEffect, useRef, useState } from 'react'
import { useControls } from './controls'
import { Buttons, FightHud } from './Hud'
import { TurnPhone, useUpright } from './Landscape'
import { Passage } from './Passage'
import { CardChoice, Over, Pause, Replace, type Settings } from './Panels'
import { playFile, prepare, prepareLater, setAmbience, whenLoaded } from '../../sound/sound'
import { canWait, cardFiles, fightFiles, loopsAhead } from './sounds'
import type { Card } from './rules/cards'
import { slashLevel } from './rules/growth'
import { Sign } from './Signs'
import { musicFor } from './rules/levels'
import { keepBest, saveRun, tapeFor } from './saves'
import { record, rewound, startTape, turnTape, type Deed, type Tape } from './sim/tape'
import type { Run } from './sim/types'
import { needsRoom, nextLevel, offer, reroll, startRun, takeCard } from './sim/world'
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
  /** For the playtest page: makes the run again for another try. Nothing of such a run is saved or can be posted. */
  remake?: () => Run
}

export function Play({ first, motion, settings, onStruggle, onLeave, remake }: PlayProps) {
  const stage = useRef<HTMLDivElement>(null)
  const trial = useRef<Trial | null>(null)
  const [run, setRun] = useState(first)
  const [firstTape] = useState(() => (remake ? null : tapeFor(first)))
  const [testing] = useState(remake !== undefined)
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
    if (!testing) saveRun(next, nextTape)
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
        if (!testing) saveRun(null)
        // Long enough to see the fall
        window.setTimeout(() => setOver({ name: 'over', best: !testing && keepBest(run, tape.current), tape: tape.current }), 700)
      },
    }
  })

  const settingsNow = useRef({ motion, muted: settings.muted })
  useEffect(() => {
    let gone = false
    let started: Trial | null = null
    if (!testing) saveRun(first, firstTape)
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
  }, [first, firstTape, testing])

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
    const next = remake?.() ?? startRun(run.blade, newSeed(), run.forged, run.difficulty)
    begin(next, testing ? null : startTape(next))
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

  return (
    <main className="trial" data-blade={run.blade} aria-label="The Endless Trial">
      <div className="trial-stage">
        <div ref={stage} className="trial-canvas" role="img" aria-label={`Level ${run.level} of the fight`} />
        {!hud && <p className="trial-loading">Loading the trial…</p>}
        {hud && <FightHud run={run} hud={hud} settings={settings} onPause={pause} touch={touch} />}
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
      {over.name === 'over' && <Over run={run} best={over.best} tape={over.tape} testing={testing} onAgain={again} onLeave={onLeave} />}
    </main>
  )
}

export const newSeed = () => crypto.getRandomValues(new Int32Array(1))[0]!
