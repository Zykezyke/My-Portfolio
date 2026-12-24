import { useEffect, useRef, type ReactNode } from 'react'
import { gameSets, type SoundSet } from '../../sound/sets'
import { useSet } from '../../sound/SoundToggle'
import { choices, type Choice, type Motion } from '../../powers/motion'
import { PostScore } from './Board'
import { boardEnabled } from './scores'
import { Controls } from './Controls'
import type { Keys } from './controls'
import { kits } from './rules/blades'
import { realmCard } from './rules/realms'
import { deriveStats, MAX_TECHNIQUES, statCards, statIds, techniqueCards, type Card } from './rules/cards'
import type { Tape } from './sim/tape'
import type { Run } from './sim/types'

/** A dialog over the game. Focus starts on its heading, so a key still held from the fight can't pick anything. */
export function Panel({ title, children, onEscape, wide = false }: { title: string; children: ReactNode; onEscape?: () => void; wide?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    const box = dialog.current!
    box.showModal()
    heading.current?.focus()
    return () => box.close()
  }, [])
  return (
    <dialog
      ref={dialog}
      className="trial-panel"
      data-wide={wide}
      aria-labelledby="panel-title"
      onCancel={(event) => {
        event.preventDefault()
        onEscape?.()
      }}
    >
      <h2 id="panel-title" ref={heading} tabIndex={-1} className="outline-none">
        {title}
      </h2>
      {children}
    </dialog>
  )
}

const text = (card: Card) => (card.type === 'stat' ? statCards[card.id] : card.type === 'realm' ? realmCard(card.id) : techniqueCards[card.id])

/** What a stat card would change, in numbers. */
const change = (run: Run, card: Card) => {
  if (card.type !== 'stat') return null
  const now = deriveStats(run.stats)
  const next = deriveStats({ ...run.stats, [card.id]: run.stats[card.id] + 1 })
  const percent = (v: number) => `${Math.round(v * 100)}%`
  switch (card.id) {
    case 'vigor':
      return `${now.maxHp} to ${next.maxHp} health`
    case 'edge':
      return `${percent(now.damage)} to ${percent(next.damage)} damage`
    case 'stride':
      return `${percent(now.speed)} to ${percent(next.speed)} speed`
    case 'mend':
      return `${percent(now.mend)} to ${percent(next.mend)} healed after each level`
    case 'guard':
      return `${percent(now.taken)} to ${percent(next.taken)} damage taken`
    case 'focus':
      return `${percent(now.cooldown)} to ${percent(next.cooldown)} cooldown`
  }
}

function CardFace({ card, run }: { card: Card; run: Run }) {
  const { name, does } = text(card)
  return (
    <>
      <span className="trial-card-type">{card.type === 'realm' ? 'Very rare' : card.type === 'stat' ? 'Stat' : 'parry' in techniqueCards[card.id] ? 'Parry technique' : 'Technique'}</span>
      <span className="trial-card-name">{name}</span>
      <span>{does}</span>
      {card.type === 'realm' && <span className="text-sm">Changes {realmCard(card.id).move} for the rest of the run. Takes no technique slot.</span>}
      {card.type === 'stat' && <span className="text-sm text-muted">{change(run, card)}</span>}
    </>
  )
}

export function CardChoice({ run, cards, onTake }: { run: Run; cards: readonly Card[]; onTake: (card: Card | null) => void }) {
  return (
    <Panel title={`Level ${run.level} cleared`} wide>
      <p className="mt-2 text-muted">Take one card into the next level.</p>
      <ul className="trial-cards">
        {cards.map((card) => (
          <li key={card.id}>
            <button type="button" className="trial-card" data-type={card.type} onClick={() => onTake(card)}>
              <CardFace card={card} run={run} />
            </button>
          </li>
        ))}
      </ul>
      <button type="button" className="button mt-6" onClick={() => onTake(null)}>
        Take none
      </button>
    </Panel>
  )
}

export function Replace({ run, card, onReplace, onBack }: { run: Run; card: Card; onReplace: (at: number) => void; onBack: () => void }) {
  return (
    <Panel title="Replace a technique" onEscape={onBack}>
      <p className="mt-2 text-muted">
        You can hold {MAX_TECHNIQUES}. Choose the one to give up for {text(card).name}: {text(card).does.toLowerCase()}
      </p>
      <ul className="mt-5 grid gap-2">
        {run.techniques.map((id, i) => (
          <li key={id}>
            <button type="button" className="trial-row" onClick={() => onReplace(i)}>
              <strong>{techniqueCards[id].name}</strong>
              <span className="text-muted">{techniqueCards[id].does}</span>
            </button>
          </li>
        ))}
      </ul>
      <button type="button" className="button mt-6" onClick={onBack}>
        Back to the cards
      </button>
    </Panel>
  )
}

export interface Settings {
  choice: Choice
  fitting: Motion
  onChoice: (choice: Choice) => void
  muted: boolean
  onMuted: (muted: boolean) => void
  keys: Keys
  onKeys: (keys: Keys) => void
}

function SetSetting({ set, label, disabled }: { set: SoundSet; label: string; disabled: boolean }) {
  const [on, change] = useSet(set)
  return (
    <label className="trial-setting">
      <input type="checkbox" checked={on} disabled={disabled} onChange={(event) => change(event.target.checked)} />
      <span>{label}</span>
    </label>
  )
}

export function SettingsRow({ choice, fitting, onChoice, muted, onMuted }: Omit<Settings, 'keys' | 'onKeys'>) {
  return (
    <div className="flex flex-wrap gap-3">
      <label className="trial-setting">
        <span>Effects and motion</span>
        <select value={choice} onChange={(event) => onChoice(event.target.value as Choice)}>
          {choices.map((value) => (
            <option key={value} value={value}>
              {value === 'auto' ? `Auto (${fitting})` : value[0]!.toUpperCase() + value.slice(1)}
            </option>
          ))}
        </select>
      </label>
      <label className="trial-setting">
        <input type="checkbox" checked={!muted} onChange={(event) => onMuted(!event.target.checked)} />
        <span>All game sound</span>
      </label>
      <fieldset className="flex basis-full flex-wrap gap-3">
        <legend className="mb-2 text-muted">Sounds you hear</legend>
        {(Object.entries(gameSets) as [SoundSet, string][]).map(([set, label]) => (
          <SetSetting key={set} set={set} label={label} disabled={muted} />
        ))}
      </fieldset>
    </div>
  )
}

export function Pause({ run, settings, onResume, onQuit }: { run: Run; settings: Settings; onResume: () => void; onQuit: () => void }) {
  const stats = statIds.filter((id) => run.stats[id] > 0)
  return (
    <Panel title="Paused" onEscape={onResume} wide>
      <div className="mt-5 flex flex-wrap gap-3">
        <button type="button" className="button button-primary" onClick={onResume}>
          Resume
        </button>
        <button type="button" className="button" onClick={onQuit}>
          Leave the trial
        </button>
      </div>
      <p className="mt-3 text-sm text-muted">If you leave, you can continue later from the start of level {run.level}.</p>
      <div className="mt-5 grid gap-x-12 gap-y-6 md:grid-cols-2">
        <Controls keys={settings.keys} onKeys={settings.onKeys} />
        <div>
          <h3 className="text-2xl">Your blade</h3>
          <p className="mt-2 mb-5">
            <strong className="text-accent">{kits[run.blade].passive.name}.</strong> <span className="text-muted">{kits[run.blade].passive.does}</span>
          </p>
          <h3 className="text-2xl">Your cards</h3>
          {run.techniques.length + run.realms.length + stats.length === 0 ? (
            <p className="mt-2 text-muted">None yet. You choose one after each level.</p>
          ) : (
            <ul className="mt-2 grid gap-1">
              {run.realms.map((id) => (
                <li key={id}>
                  <strong className="text-accent">{realmCard(id).name}.</strong> <span className="text-muted">{realmCard(id).does}</span>
                </li>
              ))}
              {run.techniques.map((id) => (
                <li key={id}>
                  <strong>{techniqueCards[id].name}.</strong> <span className="text-muted">{techniqueCards[id].does}</span>
                </li>
              ))}
              {stats.length > 0 && <li className="text-muted">{stats.map((id) => `${statCards[id].name} ×${run.stats[id]}`).join(', ')}</li>}
            </ul>
          )}
        </div>
      </div>
      <div className="mt-6">
        <SettingsRow {...settings} />
      </div>
    </Panel>
  )
}

export function Over({ run, best, tape, onAgain, onLeave }: { run: Run; best: boolean; tape: Tape | null; onAgain: () => void; onLeave: () => void }) {
  return (
    <Panel title={best ? 'Your best trial yet' : 'The trial ends here'}>
      <dl className="trial-totals">
        {[
          ['Score', run.score],
          ['Level', run.level],
          ['Enemies beaten', run.beaten],
          ['Longest combo', run.bestCombo],
        ].map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{value!.toLocaleString('en')}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-7 flex flex-wrap gap-3">
        <button type="button" className="button button-primary" onClick={onAgain}>
          Try again
        </button>
        <button type="button" className="button" onClick={onLeave}>
          Choose another blade
        </button>
      </div>
      {boardEnabled && run.score > 0 && (tape ? <PostScore tape={tape} /> : <p className="mt-5 text-sm text-muted">This run started before the game could record it, so it can’t go on the leaderboard.</p>)}
    </Panel>
  )
}
