import { useEffect, useState } from 'react'
import { Sword } from '../../components/blades/Sword'
import { bladeNames, type Blade } from '../../content/sections'
import { loadChoice, pickMotion, readSpecs, saveChoice, stepDown } from '../../powers/motion'
import { Disclaimer } from '../../sections/Contact'
import '../../styles/trial.css'
import { loadForgeResult } from '../forge/result'
import { Leaderboard, PostScore } from './Board'
import { boardEnabled } from './scores'
import { Controls, SettingsRow, type Settings } from './Panels'
import { newSeed, Play } from './Play'
import { Preview } from './Preview'
import { giftText } from './rules/forged'
import { kits } from './rules/blades'
import { loadBest, loadBestTape, loadMuted, loadRun, saveMuted } from './saves'
import type { Run } from './sim/types'
import { startRun } from './sim/world'

const blades = Object.keys(bladeNames) as Blade[]

/** The blade in the address wins, then The Forge's result, then the last run's. */
const firstBlade = (): Blade => {
  const asked = new URLSearchParams(location.search).get('blade')
  return blades.find((blade) => blade === asked) ?? loadForgeResult()?.blade ?? loadRun()?.blade ?? 'enten'
}

export default function TrialPage() {
  const [run, setRun] = useState<Run | null>(null)
  const [blade, setBlade] = useState(firstBlade)
  const [choice, setChoice] = useState(loadChoice)
  const [fitting, setFitting] = useState(() => pickMotion(readSpecs()))
  const [muted, setMuted] = useState(loadMuted)
  const motion = choice === 'auto' ? fitting : choice

  useEffect(() => {
    document.title = 'The Endless Trial | Zyke R. Victoria'
  }, [])
  useEffect(() => {
    document.documentElement.dataset.motion = motion
  }, [motion])
  useEffect(() => {
    document.documentElement.dataset.blade = run?.blade ?? blade
  }, [run, blade])

  const settings: Settings = {
    choice,
    fitting,
    onChoice: (next) => {
      setChoice(next)
      saveChoice(next)
    },
    muted,
    onMuted: (next) => {
      setMuted(next)
      saveMuted(next)
    },
  }

  if (run) return <Play first={run} motion={motion} settings={settings} onStruggle={() => setFitting(stepDown)} onLeave={() => setRun(null)} />
  return <Menu blade={blade} onBlade={setBlade} settings={settings} motion={motion} onStart={setRun} />
}

interface MenuProps {
  blade: Blade
  onBlade: (blade: Blade) => void
  settings: Settings
  motion: ReturnType<typeof pickMotion>
  onStart: (run: Run) => void
}

function Menu({ blade, onBlade, settings, motion, onStart }: MenuProps) {
  const [saved] = useState(loadRun)
  const [best] = useState(loadBest)
  const [unposted] = useState(loadBestTape)
  const [posts, setPosts] = useState(0)
  const [forged] = useState(() => loadForgeResult()?.blade)
  const kit = kits[blade]
  return (
    <>
      <a href="#main" className="button button-primary fixed top-2 left-2 z-30 not-focus:sr-only">
        Skip to content
      </a>
      <header className="fixed inset-x-0 top-0 z-20 border-b border-divider bg-canvas">
        <div className="wrap flex h-16 items-center justify-between gap-4">
          <a href="/" className="font-display text-2xl font-extrabold">
            Zyke R. Victoria
          </a>
          <nav aria-label="Site" className="flex gap-6">
            {[['/', 'Portfolio'], ['/forge', 'The Forge']].map(([href, label]) => (
              <a key={href} href={href} className="flex h-16 items-center text-base text-muted transition-colors duration-150 hover:text-text">
                {label}
              </a>
            ))}
          </nav>
        </div>
      </header>
      <main id="main" tabIndex={-1} className="overflow-x-clip pt-16 outline-none" data-blade={blade}>
        <section className="trial-hero" aria-labelledby="page-title">
          <Preview blade={blade} motion={motion} />
          <div className="wrap trial-menu">
            <div className="trial-intro">
              <h1 id="page-title" className="font-display font-black">
                The Endless Trial
              </h1>
              <p className="mt-3 max-w-[38ch] text-xl leading-snug">Pick a blade and see how many levels you last. A boss waits every fifth one.</p>
            </div>
            <fieldset className="trial-rack">
              <legend className="sr-only">Choose your blade</legend>
              {blades.map((id) => (
                <label key={id} data-blade={id} data-forged={id === forged || undefined}>
                  <input type="radio" name="blade" value={id} checked={id === blade} onChange={() => onBlade(id)} />
                  <span className="trial-rack-name">{bladeNames[id]}</span>
                  <Sword blade={id} length={id === 'koyoi' ? 1150 : 1500} frame={1520} className="trial-rack-sword" />
                  <span className="trial-rack-note">{id === forged ? 'Forged by you' : kits[id].style}</span>
                </label>
              ))}
            </fieldset>
            <div className="trial-start">
              <button type="button" className="button button-primary" onClick={() => onStart(startRun(blade, newSeed(), blade === forged))}>
                Start with {bladeNames[blade]}
              </button>
              {saved && (
                <button type="button" className="button bg-ground" onClick={() => onStart(saved)}>
                  Continue: level {saved.level}, {bladeNames[saved.blade]}
                </button>
              )}
            </div>
            {blade === forged && (
              <p className="trial-gift">
                <strong>You forged this blade.</strong> It starts every run with {giftText(blade)}.
              </p>
            )}
            <dl className="trial-kit">
              {kit.abilities.map((ability, i) => (
                <div key={ability.name}>
                  <dt>
                    <kbd>{'KLI'[i]}</kbd> {ability.name}
                    {ability.original && <span className="trial-original">Original to this game</span>}
                  </dt>
                  <dd>{ability.does}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
        <section aria-label="How to play" className="wrap grid gap-x-16 gap-y-10 py-16 md:grid-cols-2">
          <div>
            <h2 className="trial-heading">Controls</h2>
            <Controls />
            <p className="mt-4 text-muted">On a touch screen, buttons appear under or over the fight.</p>
          </div>
          <div>
            <h2 className="trial-heading">Good to know</h2>
            <ul className="mt-4 grid max-w-[52ch] list-disc gap-3 pl-5">
              <li>A pale mark over an enemy means it is about to attack. Dash through it, jump, or parry.</li>
              <li>Parry just as an attack lands and it does nothing: attackers are stunned and arrows fly back. Too early, and you only block part of it.</li>
              <li>After each level you take one card. Stats stack for as long as you last. You can hold five techniques.</li>
              <li>A True Realm card is very rare, and turns one of your blade’s techniques into something else. Hold five techniques, and the next cards are sure to have one.</li>
              <li>
                Not sure which blade is yours? <a className="text-link" href="/forge">Ask The Forge</a>. The blade it gives you starts each run with bonus stats and a free technique.
              </li>
              <li>Technique names come from Kagurabachi, but what they do here is this game’s own version. The enemies, bosses and cards are original.</li>
              <li>{boardEnabled ? 'Your run and best score stay in this browser, unless you post one.' : 'Your run and best score stay in this browser.'}</li>
            </ul>
            {best && (
              <p className="mt-5">
                Your best: <strong>{best.score.toLocaleString('en')}</strong> points, level {best.level}, with {bladeNames[best.blade]}.
              </p>
            )}
            {boardEnabled && best && unposted && <PostScore tape={unposted} onPosted={() => setPosts((n) => n + 1)} />}
            <div className="mt-6">
              <SettingsRow {...settings} />
            </div>
          </div>
        </section>
        {boardEnabled && <Leaderboard version={posts} />}
      </main>
      <footer>
        <Disclaimer />
      </footer>
    </>
  )
}
