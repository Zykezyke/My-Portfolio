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
import { CARD_CAP, CARD_EVERY, EXTRA_EVERY, extras, SKILL_CAP, skillExtras } from './rules/growth'
import { cardText, deriveStats, MAX_TECHNIQUES, statCards, statIds, techniqueCards, type Card, type TechniqueCardId } from './rules/cards'
import { kitWith, type Slot } from './rules/realms'
import { canTrain, levelOf } from './sim/world'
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

const text = (card: Card): { name: string; does: string } => (card.type === 'stat' ? statCards[card.id] : card.type === 'realm' ? realmCard(card.id) : { name: techniqueCards[card.id].name, does: cardText(card.id) })
const about = { parry: 'Parry technique', combo: 'Combo technique', none: 'Technique' }
const aboutCard = (id: TechniqueCardId) => about[(techniqueCards[id] as { about?: 'parry' | 'combo' }).about ?? 'none']

/** What a stat card would change, in numbers. */
const change = (run: Run, card: Card) => {
  if (card.type !== 'stat') return null
  const now = deriveStats(run.stats, run.grade)
  const next = deriveStats({ ...run.stats, [card.id]: run.stats[card.id] + 1 }, run.grade)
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
      <span className="trial-card-type">{card.type === 'realm' ? 'Very rare' : card.type === 'stat' ? 'Stat' : aboutCard(card.id)}</span>
      <span className="trial-card-name">{name}</span>
      <span>{does}</span>
      {card.type === 'realm' && <span className="text-sm">Changes {realmCard(card.id).move} for the rest of the run. Takes no technique slot.</span>}
      {card.type === 'technique' && (
        <span className="text-sm text-muted">
          Trained: {techniqueCards[card.id].extras.map((id, i) => `${extras[id].slice(0, -1)} (level ${EXTRA_EVERY * (i + 1)})`).join('. ')}.
        </span>
      )}
      {card.type === 'stat' && <span className="text-sm text-muted">{change(run, card)}</span>}
    </>
  )
}

export function CardChoice({ run, cards, onTake }: { run: Run; cards: readonly Card[]; onTake: (card: Card | null) => void }) {
  return (
    <Panel title="A new card" wide>
      <p className="mt-2 text-muted">
        Level {run.level} cleared. You get a card on every {CARD_EVERY}th level of your own, and you’re at {run.grade}. Take one{run.cards > 1 ? `, then ${run.cards - 1} more` : ''}.
      </p>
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

/** Points to spend on the blade's techniques and the cards held. */
export function Training({ run, onTrain, onGo }: { run: Run; onTrain: (at: number) => void; onGo: () => void }) {
  const kit = kitWith(run.blade, run.realms)
  const rows = [
    ...kit.abilities.map((ability, slot) => ({ name: ability.name, next: slot === 2 ? '10% more damage' : '10% more damage and back 3% sooner', cap: SKILL_CAP, gains: skillExtras(run.blade, slot as Slot) as readonly string[] })),
    ...run.techniques.map((id, i) => ({ name: techniqueCards[id].name, next: cardText(id, levelOf(run, i + 3) + 1), cap: CARD_CAP, gains: techniqueCards[id].extras.map((extra) => extras[extra]) as readonly string[] })),
  ]
  return (
    <Panel title="Train" wide>
      <p className="mt-2 text-muted" role="status">
        Level {run.level} cleared. {run.points === 0 ? 'All points spent.' : `${run.points} ${run.points === 1 ? 'point' : 'points'} to spend, one for each level you gained.`}
      </p>
      <ul className="trial-training">
        {rows.map(({ name, next, cap, gains }, at) => {
          const level = levelOf(run, at)
          const soon = Math.floor(level / EXTRA_EVERY)
          const gain = gains[soon]
          return (
            <li key={name}>
              <div>
                <p>
                  <strong>{name}</strong> <span className="text-muted">Level {level}{level >= cap ? ', the highest' : ` of ${cap}`}</span>
                </p>
                <div className="trial-steps" aria-hidden="true">
                  {Array.from({ length: cap }, (_, i) => (
                    <i key={i} data-on={i < level} data-gain={(i + 1) % EXTRA_EVERY === 0} />
                  ))}
                </div>
                {level < cap && <p className="text-sm">Next: {next.replace(/\.$/, '')}.</p>}
                {gain && (
                  <p className="text-sm text-muted">
                    At level {(soon + 1) * EXTRA_EVERY}: {gain}
                  </p>
                )}
              </div>
              <button type="button" className="button" disabled={!canTrain(run, at)} onClick={() => onTrain(at)} aria-label={`Train ${name}`}>
                Train
              </button>
            </li>
          )
        })}
      </ul>
      <button type="button" className="button button-primary mt-6" onClick={onGo}>
        {run.points > 0 ? `Keep the rest and start level ${run.level + 1}` : `Start level ${run.level + 1}`}
      </button>
    </Panel>
  )
}

export function Replace({ run, card, onReplace, onBack }: { run: Run; card: Card; onReplace: (at: number) => void; onBack: () => void }) {
  return (
    <Panel title="Replace a technique" onEscape={onBack}>
      <p className="mt-2 text-muted">
        You can hold {MAX_TECHNIQUES}. Choose the one to give up for {text(card).name}. The points it was trained with come back.
      </p>
      <ul className="mt-5 grid gap-2">
        {run.techniques.map((id, i) => (
          <li key={id}>
            <button type="button" className="trial-row" onClick={() => onReplace(i)}>
              <strong>
                {techniqueCards[id].name}, level {levelOf(run, i + 3)}
              </strong>
              <span className="text-muted">{cardText(id, levelOf(run, i + 3))}</span>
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
          <h3 className="text-2xl">Your techniques</h3>
          <ul className="mt-2 mb-5 grid gap-1">
            {kitWith(run.blade, run.realms).abilities.map((ability, i) => (
              <li key={ability.name}>
                <strong>{ability.name}</strong> <span className="text-muted">level {run.skills[i as Slot]} of {SKILL_CAP}</span>
              </li>
            ))}
          </ul>
          <h3 className="text-2xl">Your cards</h3>
          {run.techniques.length + run.realms.length + stats.length === 0 ? (
            <p className="mt-2 text-muted">None yet. You choose one on every {CARD_EVERY}th level of your own.</p>
          ) : (
            <ul className="mt-2 grid gap-1">
              {run.realms.map((id) => (
                <li key={id}>
                  <strong className="text-accent">{realmCard(id).name}.</strong> <span className="text-muted">{realmCard(id).does}</span>
                </li>
              ))}
              {run.techniques.map((id, i) => (
                <li key={id}>
                  <strong>{techniqueCards[id].name}, level {levelOf(run, i + 3)}.</strong> <span className="text-muted">{cardText(id, levelOf(run, i + 3))}</span>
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
          ['Levels cleared', run.level - 1],
          ['Enemies defeated', run.beaten],
          ['Bosses defeated', run.bosses],
          ['Longest combo', run.bestCombo],
          ['Total damage', run.damage],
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
