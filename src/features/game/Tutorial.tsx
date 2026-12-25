import { useCallback, useEffect, useRef, useState } from 'react'
import { bladeNames, type Blade } from '../../content/sections'
import type { Motion } from '../../powers/motion'
import { playFile, prepareLater, setAmbience, whenLoaded } from '../../sound/sound'
import { actions, useControls, type Action, type Keys } from './controls'
import { Buttons, FightHud } from './Hud'
import { TurnPhone, useUpright } from './Landscape'
import { Panel, Pause, type Settings } from './Panels'
import { Passage } from './Passage'
import { newSeed } from './Play'
import { lessons } from './rules/lessons'
import { slashLevel } from './rules/growth'
import { Sign, techniqueSign, type SignId } from './Signs'
import { createCoach, tutorialRun, type Guide, type Part } from './sim/coach'
import { canWait, fightFiles } from './sounds'
import type { Hud, Trial } from './view/start'

/* The tutorial: the same fight with a coach. It keeps nothing, so a saved run and the best score stay as they are. */

/** Milliseconds it waits for its sounds. */
const WAITS = 6000

type Over = 'none' | 'paused' | 'passing' | 'fell' | 'done'

interface TutorialProps {
  motion: Motion
  settings: Settings
  /** The blade picked on the menu, for the trial afterwards. */
  blade: Blade
  onStruggle: () => void
  onLeave: () => void
  /** Straight on to a run. */
  onTrial?: () => void
}

export function Tutorial({ motion, settings, blade, onStruggle, onLeave, onTrial }: TutorialProps) {
  const stage = useRef<HTMLDivElement>(null)
  const trial = useRef<Trial | null>(null)
  const [run] = useState(() => tutorialRun(newSeed()))
  const [guide, setGuide] = useState<Guide | null>(null)
  const [coach] = useState(() => createCoach('lessons', setGuide))
  const [hud, setHud] = useState<Hud | null>(null)
  const [over, setOver] = useState<Over>('none')
  const [passing, setPassing] = useState(false)
  const [failed, setFailed] = useState(false)

  const music = hud?.music ?? 'trial-loop'
  useEffect(() => setAmbience('enten', music), [music])
  useEffect(() => prepareLater(['boss-loop']), [])

  const pause = useCallback(() => setOver((now) => (now === 'none' ? 'paused' : now)), [])
  const { held, touch } = useControls(settings.keys, over === 'none' && !failed, pause)

  const upright = useUpright()
  const [wasUpright, setWasUpright] = useState(upright)
  if (upright !== wasUpright) {
    setWasUpright(upright)
    if (upright) pause()
  }

  // One small sound for each time it was done, and a larger one for the fifth
  const counted = useRef(0)
  useEffect(() => {
    const count = guide?.part === 'lessons' ? guide.count : 0
    if (count > counted.current) playFile(guide!.stage === 'done' ? 'reward' : 'train', 0, guide!.stage === 'done' ? 1 : 0.5)
    counted.current = count
  }, [guide])

  const begin = (part: Part) => {
    coach.turnTo(part)
    trial.current?.play(tutorialRun(newSeed()))
  }

  const won = () => {
    if (guide?.part === 'boss') return setOver('done')
    if (motion === 'none') return begin('boss')
    playFile('sprint')
    setPassing(true)
    setOver('passing')
  }
  const calls = useRef({ held, onStruggle, won })
  useEffect(() => {
    calls.current = { held, onStruggle, won }
  })

  const settingsNow = useRef({ motion, muted: settings.muted })
  useEffect(() => {
    let gone = false
    let started: Trial | null = null
    // The boss needs its own, which a run only loads later
    const files = fightFiles({ ...run, level: 10 })
    prepareLater(files.filter(canWait))
    const sounds = Promise.race([whenLoaded(files.filter((name) => !canWait(name))), new Promise((resolve) => window.setTimeout(resolve, WAITS))])
    Promise.all([import('./view/start'), sounds])
      .then(([{ startTrial }]) =>
        gone
          ? null
          : startTrial({
              parent: stage.current!,
              run,
              coach,
              ...settingsNow.current,
              held: () => calls.current.held(),
              onHud: setHud,
              onTick: () => {},
              // Not in the middle of drawing a frame
              onWon: () => void window.setTimeout(() => calls.current.won()),
              onOver: () => void window.setTimeout(() => setOver('fell'), 700),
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
  }, [run, coach])

  useEffect(() => {
    settingsNow.current = { motion, muted: settings.muted }
    trial.current?.setMotion(motion)
    trial.current?.mute(settings.muted)
  }, [motion, settings.muted])
  useEffect(() => trial.current?.pause(over === 'paused' || over === 'passing'), [over])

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

  const instead = guide?.part === 'boss' ? 'The boss' : guide?.part === 'crowd' ? 'The crowd' : `Lesson ${(guide?.lesson ?? 0) + 1} of ${lessons.length}`
  return (
    <main className="trial" data-blade="enten" aria-label="The Endless Trial, tutorial">
      <div className="trial-stage">
        <div ref={stage} className="trial-canvas" role="img" aria-label="The tutorial’s fight" />
        {!hud && <p className="trial-loading">Loading the tutorial…</p>}
        {hud && <FightHud run={run} hud={hud} settings={settings} onPause={pause} touch={touch} instead={instead} />}
        {hud && guide && !hud.intro && hud.phase !== 'over' && hud.phase !== 'won' && <Lesson guide={guide} keys={settings.keys} />}
      </div>
      <Buttons run={run} level={1} slash={slashLevel(run.grade)} hud={hud} keys={settings.keys} touch={touch} unlocked={guide?.open} press={guide?.press} />

      {upright && (over === 'none' || over === 'paused') ? (
        <TurnPhone onLeave={onLeave} />
      ) : (
        over === 'paused' && <Pause run={run} settings={settings} tutorial="If you leave, the tutorial starts from the beginning next time." onResume={() => setOver('none')} onQuit={onLeave} />
      )}
      {passing && (
        <Passage level={1} title="The boss" note="The last lesson" blade="enten" motion={motion} onCovered={() => begin('boss')} onOpening={() => setOver('none')} onDone={() => setPassing(false)} />
      )}
      {over === 'fell' && (
        <Panel title="You fell">
          <p className="mt-2 text-muted">That happens to everyone, and nobody keeps score here. You start again from {guide?.part === 'boss' ? 'the boss' : 'the crowd'}.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              className="button button-primary"
              onClick={() => {
                begin(guide?.part ?? 'crowd')
                setOver('none')
              }}
            >
              <Sign id="again" />
              Try again
            </button>
            <button type="button" className="button" onClick={onLeave}>
              <Sign id="leave" />
              Leave the tutorial
            </button>
          </div>
        </Panel>
      )}
      {over === 'done' && (
        <Panel title="Tutorial complete">
          <p className="mt-3">You are ready for the trial. There, beaten enemies also give experience, and every few levels you choose a card that changes how you fight.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            {onTrial && (
              <button type="button" className="button button-primary" onClick={onTrial}>
                <Sign id="slash" />
                Start with {bladeNames[blade]}
              </button>
            )}
            <button type="button" className={onTrial ? 'button' : 'button button-primary'} onClick={onLeave}>
              <Sign id="back" />
              Back to the menu
            </button>
          </div>
        </Panel>
      )}
    </main>
  )
}

const slots = { primary: 0, secondary: 1, special: 2 } as const
const signOf = (id: Action): SignId => (id === 'primary' || id === 'secondary' || id === 'special' ? techniqueSign('enten', slots[id]) : id)

/** An action as it is pressed here: its key, or the icon of its button on a touch screen. */
const Press = ({ id, keys }: { id: Action; keys: Keys }) => (
  <span className="trial-press">
    <kbd className="trial-by-key">{keys[id].label}</kbd>
    <span className="trial-by-touch">
      <Sign id={signOf(id)} />
      <span className="sr-only">{actions[id].name}</span>
    </span>
  </span>
)

/** A lesson's text, with its `[actions]` as they are pressed here. */
const Said = ({ text, keys }: { text: string; keys: Keys }) => text.split(/\[(\w+)\]/).map((part, i) => (i % 2 ? <Press key={i} id={part as Action} keys={keys} /> : part))

function Lesson({ guide, keys }: { guide: Guide; keys: Keys }) {
  const { part, stage, title, text, count, goal } = guide
  // While something is shown, only its name is
  if (stage === 'scene')
    return (
      <div className="trial-lesson" data-stage="scene" role="status">
        <p className="trial-lesson-title">{title}</p>
      </div>
    )
  return (
    <>
      {stage === 'ask' && <div className="trial-still" aria-hidden="true" />}
      <div key={stage === 'ask' ? `ask ${title}` : title} className="trial-lesson" data-stage={stage} data-part={part}>
        <div role="status">
          <p className="trial-lesson-title">{stage === 'done' ? 'Well done' : title}</p>
          {stage !== 'done' && (
            <p>
              <Said text={text} keys={keys} />
            </p>
          )}
        </div>
        {part === 'lessons' && stage !== 'ask' && (
          <p className="trial-counts">
            <span className="sr-only">
              {count} of {goal}
            </span>
            {Array.from({ length: goal }, (_, i) => (
              <i key={i} data-on={i < count || undefined} aria-hidden="true" />
            ))}
          </p>
        )}
        {part === 'crowd' && stage === 'practice' && count < goal && (
          <p className="trial-counts">
            <strong>{goal - count}</strong> left
          </p>
        )}
      </div>
    </>
  )
}
