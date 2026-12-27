import { lazy, Suspense, useEffect, useState, useSyncExternalStore } from 'react'
import { Header } from '../../components/Header'
import { NameForm } from '../../components/NameForm'
import { SheathedSword } from '../../components/blades/SheathedSword'
import { bladeFromSlug, bladeNames, type Blade } from '../../content/sections'
import { usePlayer } from '../../hooks/usePlayer'
import { loadPlayer } from '../../lib/player'
import { gameSets } from '../../sound/sets'
import { SoundSets, SoundToggle } from '../../sound/SoundToggle'
import { onSound, ownSwitch, play, prepare, prepareLater, setAmbience, setSound, soundIsOn } from '../../sound/sound'
import { loadChoice, pickMotion, readSpecs, saveChoice, stepDown } from '../../powers/motion'
import { Disclaimer } from '../../sections/Contact'
import '../../styles/trial.css'
import { loadForgeResult } from '../forge/result'
import { Leaderboard, PostScore } from './Board'
import { boardEnabled } from './scores'
import { SettingsRow, type Settings } from './Panels'
import { Controls } from './Controls'
import { layDown, standUp, TurnPhone, useUpright } from './Landscape'
import { Opening } from './Opening'
import { newSeed, Play } from './Play'
import { Sign, techniqueSign } from './Signs'
import { Preview } from './Preview'
import { Tutorial } from './Tutorial'
import type { Setup } from './playtest'
import { giftText } from './rules/forged'
import { kits } from './rules/blades'
import { poiseText } from './rules/parry'
import { ECLOSION } from './rules/pool'
import { difficulties, difficultyIds, type Difficulty } from './rules/difficulty'
import { loadBest, loadBestTape, loadDifficulty, loadKeys, loadRun, saveDifficulty, saveKeys } from './saves'
import type { Slot } from './rules/realms'
import type { Run } from './sim/types'
import { startRun } from './sim/world'
import { awakenedText, CARD_CAP, CARD_EVERY, masteredText, regenText, SKILL_CAP, SKILL_EVERY, SLASH_CAP, SLASH_EVERY } from './rules/growth'
import { chargeLine } from './rules/charge'
import { canWait, fightFiles, loopsAhead } from './sounds'

/** Only in test copies of the site, at /trial?playtest. The live build leaves it out altogether. */
const Playtest = __PLAYTEST__ ? lazy(() => import('./Playtest')) : null
const playtests = () => Playtest !== null && new URLSearchParams(location.search).has('playtest')

/** Fetches what only a fight needs, for someone about to start one. */
const aboutToStart = (blade: Blade) => {
  prepare(fightFiles({ blade, realms: [] }).filter((name) => !canWait(name)))
  prepareLater(loopsAhead(1).slice(0, 1))
  void import('./view/start').catch(() => {
    // Play.tsx tries again, and says so if it still fails
  })
}

const blades = Object.keys(bladeNames) as Blade[]
/** The same for someone about to pick a blade, whose opening is then heard. */
const aboutToPick = () => prepare(blades)

// The game is heard or not whatever the rest of the site does
ownSwitch('trial-sound', true)

/** The blade in the address wins, then The Forge's result, then the last run's. */
const firstBlade = (): Blade =>
  bladeFromSlug(new URLSearchParams(location.search).get('blade')) ?? loadForgeResult()?.blade ?? loadRun()?.blade ?? 'enten'

const freshRun = (blade: Blade, difficulty: Difficulty) => startRun(blade, newSeed(), blade === loadForgeResult()?.blade, difficulty)

export default function TrialPage() {
  const [run, setRun] = useState<Run | null>(null)
  /** The tutorial is always played with the same blade, whichever is picked. */
  const [learning, setLearning] = useState(false)
  /** What is picked on the playtest page, kept while its fight is on, and how to make the run that is being tried out again, on the playtest page. */
  const [setup, setSetup] = useState<Setup | null>(null)
  const [remake, setRemake] = useState<(() => Run) | null>(null)
  const [blade, setBlade] = useState(firstBlade)
  const [choice, setChoice] = useState(loadChoice)
  const [fitting, setFitting] = useState(() => pickMotion(readSpecs()))
  const muted = !useSyncExternalStore(onSound, soundIsOn)
  const [keys, setKeys] = useState(loadKeys)
  const motion = choice === 'auto' ? fitting : choice
  const [opening, setOpening] = useState(() => motion !== 'none' && !playtests())

  useEffect(() => {
    document.title = 'The Endless Trial | Zyke R. Victoria'
  }, [])
  useEffect(() => {
    document.documentElement.dataset.motion = motion
  }, [motion])
  useEffect(() => {
    document.documentElement.dataset.blade = learning ? 'enten' : (run?.blade ?? blade)
    // The fight sets its own
    if (!run && !learning) setAmbience(blade)
    const files = fightFiles(run ?? { blade, realms: [] })
    // While choosing, as soon as something can be heard. The fight itself waits for them, see Play.tsx
    prepareLater(files.filter((name) => !canWait(name)))
    // Only a fight plays these
    if (run) prepareLater(files.filter(canWait))
  }, [run, blade, learning])
  // Every blade that can be picked has its opening
  useEffect(() => prepareLater(blades), [])
  useEffect(() => () => setAmbience(null), [])

  const settings: Settings = {
    choice,
    fitting,
    onChoice: (next) => {
      setChoice(next)
      saveChoice(next)
    },
    muted,
    onMuted: (next) => void setSound(!next),
    keys,
    onKeys: (next) => {
      setKeys(next)
      saveKeys(next)
    },
  }

  const leave = () => {
    standUp()
    setRun(null)
    setLearning(false)
  }
  // Once it has started, the fight itself waits for the phone to be turned back
  const upright = useUpright()
  const [launched, setLaunched] = useState(false)
  const playing = run !== null || learning
  if (launched !== (playing && (launched || !upright))) setLaunched(!launched)
  if (playing && !launched) return <TurnPhone onLeave={leave} />
  if (run) return <Play first={run} motion={motion} settings={settings} onStruggle={() => setFitting(stepDown)} onLeave={leave} remake={remake ?? undefined} />
  if (Playtest && playtests())
    return (
      <Suspense>
        <Playtest
          setup={setup}
          onSetup={setSetup}
          onStart={(make) => {
            void layDown()
            setRemake(() => make)
            setRun(make())
          }}
        />
      </Suspense>
    )
  if (learning)
    return (
      <Tutorial
        motion={motion}
        settings={settings}
        blade={blade}
        onStruggle={() => setFitting(stepDown)}
        onLeave={leave}
        // Runs go under a name, which the menu asks for, and one that is saved is not replaced without a word
        onTrial={
          loadPlayer() && !loadRun()
            ? () => {
                setLearning(false)
                setRun(freshRun(blade, loadDifficulty()))
              }
            : undefined
        }
      />
    )
  return (
    <>
      <Menu blade={blade} onBlade={setBlade} settings={settings} motion={motion} arriving={opening} onStart={setRun} onLearn={() => setLearning(true)} />
      {opening && <Opening blade={blade} motion={motion} onDone={() => setOpening(false)} />}
    </>
  )
}

interface MenuProps {
  blade: Blade
  onBlade: (blade: Blade) => void
  settings: Settings
  motion: ReturnType<typeof pickMotion>
  /** Whether the opening is still on its way here. */
  arriving: boolean
  onStart: (run: Run) => void
  onLearn: () => void
}

function Menu({ blade, onBlade, settings, motion, arriving, onStart, onLearn }: MenuProps) {
  const [saved] = useState(loadRun)
  const [best] = useState(loadBest)
  const [unposted] = useState(loadBestTape)
  const [posts, setPosts] = useState(0)
  const [forged] = useState(() => loadForgeResult()?.blade)
  const [difficulty, setDifficulty] = useState(loadDifficulty)
  const [showing, setShowing] = useState<Slot | 'charge' | null>(null)
  const kit = kits[blade]
  const { keys } = settings
  const moves = [
    { slot: 'charge' as const, sign: 'slash' as const, key: keys.slash.label, name: 'Normal attack', does: chargeLine(blade) },
    ...kit.abilities.map(({ name, does }, i) => ({ slot: i as Slot, sign: techniqueSign(blade, i as Slot), key: keys[(['primary', 'secondary', 'special'] as const)[i]!].label, name, does })),
  ]
  const shown = moves.find(({ slot }) => slot === showing)
  const { player, lost, claim } = usePlayer()
  const pick = (next: Blade) => {
    play('unsheathe')
    onBlade(next)
  }
  const go = (run: Run) => {
    void layDown()
    onStart(run)
  }
  const start = () => go(freshRun(blade, difficulty))
  const resume = saved && (
    <button type="button" className="button bg-ground" onClick={() => go(saved)}>
      <Sign id="play" />
      Continue: level {saved.level}, {bladeNames[saved.blade]}, {difficulties[saved.difficulty].name}
    </button>
  )
  return (
    <>
      <a href="#main" className="button button-primary fixed top-2 left-2 z-30 not-focus:sr-only">
        Skip to content
      </a>
      <Header page="/trial" />
      <main id="main" tabIndex={-1} className="overflow-x-clip pt-16 outline-none" data-blade={blade}>
        <section className="trial-hero" aria-labelledby="page-title">
          <Preview blade={blade} motion={motion} arriving={arriving} onShowing={setShowing} />
          <div className="wrap trial-menu">
            <div className="trial-intro">
              <h1 id="page-title" className="font-display font-black">
                The Endless Trial
              </h1>
              <p className="mt-3 max-w-[38ch] text-xl leading-snug">Pick a blade and see how long you last. Bosses wait along the way, and something worse on level 25.</p>
            </div>
            {!forged && (
              <p className="trial-gift">
                <strong>No forged blade yet?</strong> <a className="text-link" href="/forge">Forge one first</a> for a boost, or just play.
              </p>
            )}
            <fieldset className="trial-rack" onPointerEnter={aboutToPick} onFocus={aboutToPick}>
              <legend className="sr-only">Choose your blade</legend>
              {blades.map((id) => (
                <label key={id} data-blade={id} data-forged={id === forged || undefined}>
                  <input type="radio" name="blade" value={id} checked={id === blade} onChange={() => pick(id)} />
                  <span className="trial-rack-name">{bladeNames[id]}</span>
                  <SheathedSword blade={id} tip={id === 'koyoi' ? 1190 : 1540} frame={1560} className="trial-rack-sword" />
                  <span className="trial-rack-note">{id === forged ? 'Forged by you: boosted' : kits[id].style}</span>
                </label>
              ))}
            </fieldset>
            <fieldset className="trial-odds" aria-describedby="odds-note">
              <legend>Difficulty</legend>
              {difficultyIds.map((id) => (
                <label key={id} data-odds={id}>
                  <input
                    type="radio"
                    name="difficulty"
                    value={id}
                    checked={id === difficulty}
                    onChange={() => {
                      setDifficulty(id)
                      saveDifficulty(id)
                    }}
                  />
                  <span>
                    <Sign id={`odds-${id}`} />
                    {difficulties[id].name}
                  </span>
                </label>
              ))}
              <p id="odds-note" aria-live="polite">
                {difficulties[difficulty].does} Score ×{difficulties[difficulty].score}.
              </p>
            </fieldset>
            <div className="trial-start" onPointerEnter={() => aboutToStart(blade)} onFocus={() => aboutToStart(blade)}>
              {player ? (
                <>
                  <button type="button" className="button button-primary" onClick={start}>
                    <Sign id="slash" />
                    Start with {bladeNames[blade]}
                  </button>
                  {resume}
                  <p className="trial-who">
                    Playing as <strong>{player.name}</strong>. <a className="text-link" href="#leaderboard">See the leaderboard</a>
                  </p>
                </>
              ) : (
                <NameForm claim={claim} onNamed={start} sign={<Sign id="slash" />} action={`Start with ${bladeNames[blade]}`} lost={lost}>
                  {resume}
                </NameForm>
              )}
              {__PLAYTEST__ && (
                <a className="button bg-ground" href="/trial?playtest">
                  Playtest the latest changes
                </a>
              )}
              <div className="trial-learn">
                <button
                  type="button"
                  className="button bg-ground"
                  onClick={() => {
                    void layDown()
                    onLearn()
                  }}
                >
                  <Sign id="lesson" />
                  Play the tutorial
                </button>
                <p>New here? Learn to fight step by step. Optional, and always with {bladeNames.enten}.</p>
              </div>
            </div>
            {blade === forged && (
              <p className="trial-gift">
                <strong>Your forged blade is boosted.</strong> It starts every run with {giftText(blade)}.
              </p>
            )}
          </div>
          {/* What the fighter is showing, for those who can see it. The descriptions are right below */}
          {shown && (
            <p className="trial-caption" aria-hidden="true">
              <kbd>{shown.key}</kbd> <Sign id={shown.sign} /> {shown.slot === 'charge' ? 'Charged attack' : shown.name}
            </p>
          )}
        </section>
        <section aria-label={`What ${bladeNames[blade]} can do`} className="trial-band">
          <dl className="trial-kit wrap">
            <div className="trial-passive">
              <Sign id={`passive-${blade}`} />
              <dt>
                <span className="trial-always">Always on</span> {kit.passive.name}
              </dt>
              <dd>{kit.passive.does}</dd>
            </div>
            {moves.map(({ slot, sign, key, name, does }) => (
              <div key={slot} data-showing={showing === slot || undefined}>
                <Sign id={sign} />
                <dt>
                  <kbd>{key}</kbd> {name}
                </dt>
                <dd>{does}</dd>
              </div>
            ))}
          </dl>
        </section>
        <Leaderboard version={posts} best={best}>
          {boardEnabled && best && unposted && <PostScore tape={unposted} onPosted={() => setPosts((n) => n + 1)} />}
        </Leaderboard>
        <section aria-label="How to play" className="wrap grid gap-x-16 gap-y-10 py-16 md:grid-cols-2">
          <div>
            <h2 className="trial-heading">Controls</h2>
            <Controls blade={blade} keys={settings.keys} onKeys={settings.onKeys} />
            <p className="mt-4 text-muted">On a touch screen, the same buttons appear on the screen. On a phone, turn it sideways to play.</p>
          </div>
          <div>
            <h2 className="trial-heading">Good to know</h2>
            <ul className="mt-4 grid max-w-[52ch] list-disc gap-3 pl-5">
              <li>Red ground shows where an attack will land, and it fills up until it does. Get out of it, dash through the attack, or parry with {settings.keys.parry.label}.</li>
              <li>When the whole ground turns red, climb a ledge. Green light marks where you are safe, and gold arrows point to what protects a boss.</li>
              <li>Ledges hold things worth fetching: health, gauge, or a short burst of strength. Press down to drop from one.</li>
              <li>Parry just as an attack lands and it does nothing: attackers are stunned, and whatever they shot flies back at them. Too early, and you only block part of it.</li>
              <li>Parries in a row build strength. {poiseText}</li>
              <li>Every technique that stops attacks counts as a parry, and every one that carries you off counts as a dash, so cards for those work with them too. Cards about weakened enemies count drunk, zapped and blinded ones.</li>
              <li>What a technique grows or sends along the ground goes over the edge of a ledge and on below, so it is worth using from up high.</li>
              <li>{bladeNames.magatsumi} has no gauge, but a life pool. Its garden opens and closes with {settings.keys.special.label}, takes the life of everyone who falls while it is open, and evolves with its other techniques as the pool fills. Fully grown, it stays open for free, and {settings.keys.special.label} calls {ECLOSION.name} instead: one cut through everything on the map, for {ECLOSION.costs.toLocaleString('en')} life.</li>
              <li>Up with a slash cuts upwards. Down in the air slams into the ground. Down on the ground crouches, and a dash from there is a slide.</li>
              <li>Hold {settings.keys.slash.label} after a slash to charge your next one. The longer you hold, the harder it hits and the further it carries you, and nothing can hurt you on the way. You can walk and jump while you charge. A hit costs you a third of it, and a dash, a parry or a technique ends it.</li>
              <li>Your normal attack starts out weak. It gets faster and stronger on every {SLASH_EVERY}nd level of your own, up to level {SLASH_CAP}, and its charged attack grows twice as much.</li>
              <li>Shields stop slashes from the front. Get behind them, over them, or keep hitting until they break. Take down flag bearers early: everyone near them is stronger.</li>
              <li>Beaten enemies give experience, and each level you gain makes you stronger. Your blade’s techniques go up by themselves, on every {SKILL_EVERY}th level of your own. At level {SKILL_CAP}, the highest, they also give you {masteredText(blade)}.</li>
              <li>{regenText(blade)}</li>
              <li>You choose one of five cards on every {CARD_EVERY}th level of your own, and can deal each place again twice. A card you deal away doesn’t come back to that choice. Copies of an ability stack up to {CARD_CAP}, and its next copy always comes up right after you take one. You can hold five different abilities.</li>
              <li>Keep landing hits to build a combo. It multiplies your score, from rank F up to A, and ends if you wait too long or get hit too often.</li>
              <li>There is a boss every tenth level. When nothing seems to hurt one, look for what is protecting it.</li>
              <li>An Awakened card turns one of your blade’s three techniques into something else, for the rest of the run. Each technique has two that play in different ways, and can hold one. They come up often until all three of yours are Awakened. On every blade but {bladeNames.magatsumi}, each also gives you {awakenedText}. Every Awakened technique has two ability cards made for it, and each of those you hold has it ready 10% sooner.</li>
              <li>
                Not sure which blade is yours? <a className="text-link" href="/forge">Ask The Forge</a>. The blade it gives you starts each run with bonus stats and a free ability.
              </li>
              <li>The blades and techniques are inspired by Kagurabachi, but their names and what they do here are this game’s own.</li>
              <li>{boardEnabled ? 'Your run and best score stay in this browser, unless you post one.' : 'Your run and best score stay in this browser.'}</li>
            </ul>
            <div className="mt-6">
              <SettingsRow {...settings} />
            </div>
          </div>
        </section>
      </main>
      <footer>
        <Disclaimer />
      </footer>
      <aside aria-label="Sound settings" className="motion-control">
        <SoundToggle />
        <SoundSets sets={gameSets} />
      </aside>
    </>
  )
}
