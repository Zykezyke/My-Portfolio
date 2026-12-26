import { useEffect, useRef, type ReactNode } from 'react'
import { gameSets, type SoundSet } from '../../sound/sets'
import { useSet } from '../../sound/SoundToggle'
import { choices, type Choice, type Motion } from '../../powers/motion'
import { PostScore } from './Board'
import { boardEnabled } from './scores'
import { Controls } from './Controls'
import type { Keys } from './controls'
import { bladeNames, type Blade } from '../../content/sections'
import { kits } from './rules/blades'
import { kitWith, PAIRED, pairedWith, realmCard, realmsLeft, slotNames, slotOf, slots, type RealmId, type Slot } from './rules/realms'
import { difficulties } from './rules/difficulty'
import { awakenedText, CARD_CAP, CARD_EVERY, CARD_EXTRAS, extras, masteredText, regenText, SKILL_CAP, SKILL_EVERY, SLASH_CAP, SLASH_EVERY, slashLevel } from './rules/growth'
import { chargeText } from './rules/charge'
import { cardText, MAX_TECHNIQUES, REROLLS, statCards, statIds, statsOf, techniqueCards, type Card, type StatId, type TechniqueCardId } from './rules/cards'
import { copiesOf } from './sim/world'
import type { Tape } from './sim/tape'
import type { Run } from './sim/types'
import { looksOf, Sign, techniqueSign } from './Signs'

/** A dialog over the game. Focus starts on its heading, so a key still held from the fight can't pick anything. */
export function Panel({ title, children, onEscape, look = 'plain' }: { title: string; children: ReactNode; onEscape?: () => void; look?: 'plain' | 'wide' | 'hand' }) {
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
      data-look={look}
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

const nameOf = (card: Card) => (card.type === 'stat' ? statCards[card.id].name : card.type === 'realm' ? realmCard(card.id).name : techniqueCards[card.id].name)
const about = { parry: 'Parry ability', combo: 'Combo ability', none: 'Ability' }
const aboutCard = (id: TechniqueCardId) => about[(techniqueCards[id] as { about?: 'parry' | 'combo' }).about ?? 'none']

/** What a stat card would change, in numbers. */
const change = (run: Run, id: StatId) => {
  const now = statsOf(run)
  const next = statsOf({ ...run, stats: { ...run.stats, [id]: run.stats[id] + 1 } })
  const percent = (v: number) => `${Math.round(v * 100)}%`
  switch (id) {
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

/** How many copies are held, out of those that count. */
export const Copies = ({ held, next = false }: { held: number; next?: boolean }) => (
  <span className="trial-copies" aria-hidden="true">
    {Array.from({ length: CARD_CAP }, (_, i) => (
      <i key={i} data-on={i < held} data-next={next && i === held} data-gain={(CARD_EXTRAS as readonly number[]).includes(i + 1)} />
    ))}
  </span>
)

const sooner = `${Math.round(PAIRED * 100)}%`

/** The blade's three techniques side by side, to show which of them are Awakened or are about to be. */
const Three = ({ blade, lit }: { blade: Blade; lit: readonly Slot[] }) => (
  <span className="trial-three" aria-hidden="true">
    {slots.map((slot) => (
      <span key={slot} data-on={lit.includes(slot)}>
        <Sign id={techniqueSign(blade, slot)} />
      </span>
    ))}
  </span>
)

/** What an Awakened card changes comes before anything else, and then where it leads. */
function RealmFace({ id, run }: { id: RealmId; run: Run }) {
  const { move, title, path, does, pairs } = realmCard(id)
  const slot = slotOf(id)
  return (
    <>
      <span className="trial-wakes">
        <Three blade={run.blade} lit={[slot]} />
        <span>
          Awakens your {slotNames[slot]}
          <span data-again={!title}>
            , <strong>{move}</strong>
          </span>
        </span>
      </span>
      <span className="trial-card-name">{title || move}</span>
      <span className="trial-path">{path}</span>
      <span>{does}</span>
      {run.blade !== 'magatsumi' && <span className="trial-besides">Also {awakenedText}.</span>}
      <span className="trial-card-note">
        Made for{' '}
        {pairs.map((pair) => (
          <span key={pair} className="trial-pair" data-held={run.techniques.includes(pair)}>
            <Sign id={looksOf({ type: 'technique', id: pair }).sign} />
            {techniqueCards[pair].name}
            {run.techniques.includes(pair) && ' (held)'}{' '}
          </span>
        ))}
      </span>
    </>
  )
}

/** Says which Awakened techniques of the run an ability card was made for. */
function Pairing({ id, run }: { id: TechniqueCardId; run: Run }) {
  const realms = pairedWith(id, run.realms)
  if (realms.length === 0) return null
  return (
    <span className="trial-fits">
      Made for your {realms.map((realm) => realmCard(realm).title || realmCard(realm).move).join(' and ')}: ready {sooner} sooner
    </span>
  )
}

function CardFace({ card, run }: { card: Card; run: Run }) {
  const held = card.type === 'technique' ? copiesOf(run, card.id) : 0
  const gain = CARD_EXTRAS.findIndex((at) => at > held)
  if (card.type === 'realm') return <RealmFace id={card.id} run={run} />
  return (
    <>
      <span className="trial-card-head">
        <Sign id={looksOf(card).sign} />
        <span>{card.type === 'stat' ? 'Stat' : held ? `Copy ${held + 1} of ${CARD_CAP}` : aboutCard(card.id)}</span>
      </span>
      <span className="trial-card-name">{nameOf(card)}</span>
      {card.type === 'stat' && (
        <>
          <span>{statCards[card.id].does}</span>
          <span className="trial-card-note">{change(run, card.id)}</span>
        </>
      )}
      {card.type === 'technique' && (
        <>
          <span>{cardText(card.id, held + 1, run.blade)}</span>
          <Pairing id={card.id} run={run} />
          <Copies held={held} next />
          <span className="trial-card-note">
            <Sign id={techniqueCards[card.id].extras[gain]!} />
            {held + 1 === CARD_EXTRAS[gain] ? 'Now also' : `With ${CARD_EXTRAS[gain]}`}: {extras[techniqueCards[card.id].extras[gain]!].replace(/\.$/, '')}
          </span>
        </>
      )}
    </>
  )
}

export function CardChoice({ run, cards, onTake, onReroll }: { run: Run; cards: readonly Card[]; onTake: (card: Card | null) => void; onReroll: (at: number) => void }) {
  return (
    <Panel title="Choose a card" look="hand">
      <p className="trial-hand-note">{run.cards > 1 ? `You have ${run.cards} to choose. ` : ''}Each place can be dealt again twice, and a card dealt away doesn’t come back this time.{run.techniques.length < MAX_TECHNIQUES && ` Stat cards join in once you hold ${MAX_TECHNIQUES} different ability cards.`}</p>
      <p className="trial-awake">
        <Three blade={run.blade} lit={run.realms.map(slotOf)} />
        <span>
          <strong>
            {run.realms.length} of {slots.length} Awakened.
          </strong>
          <span> {realmsLeft(run.blade, run.realms).length > 0 ? 'Awakened cards come up often until all three are.' : 'From here on it’s all about your other cards.'}</span>
        </span>
      </p>
      <ul className="trial-cards">
        {cards.map((card, at) => {
          const left = REROLLS - run.rerolls[at]!
          return (
            <li key={at}>
              <button key={card.id} type="button" className="trial-card" data-type={card.type} data-tone={looksOf(card).tone} onClick={() => onTake(card)}>
                <CardFace card={card} run={run} />
              </button>
              <button type="button" className="trial-again" disabled={left === 0} onClick={() => onReroll(at)} aria-label={`Deal ${nameOf(card)} again, ${left} left`}>
                <Sign id="again" />
                {Array.from({ length: REROLLS }, (_, i) => (
                  <i key={i} data-on={i < left} />
                ))}
              </button>
            </li>
          )
        })}
      </ul>
      <button type="button" className="trial-none" onClick={() => onTake(null)}>
        <Sign id="none" />
        Take none
      </button>
    </Panel>
  )
}

export function Replace({ run, card, onReplace, onBack }: { run: Run; card: Card; onReplace: (at: number) => void; onBack: () => void }) {
  return (
    <Panel title="Replace an ability" onEscape={onBack}>
      <p className="mt-2 text-muted">
        You can hold {MAX_TECHNIQUES} different ones. Choose the one to give up for {nameOf(card)}. Its copies go with it.
      </p>
      <ul className="mt-5 grid gap-2">
        {run.techniques.map((id, i) => (
          <li key={id}>
            <button type="button" className="trial-row" onClick={() => onReplace(i)}>
              <Sign id={looksOf({ type: 'technique', id }).sign} />
              <strong>
                {techniqueCards[id].name}
                {copiesOf(run, id) > 1 && ` ×${copiesOf(run, id)}`}
              </strong>
              <span className="text-muted">{cardText(id, copiesOf(run, id), run.blade)}</span>
            </button>
          </li>
        ))}
      </ul>
      <button type="button" className="button mt-6" onClick={onBack}>
        <Sign id="back" />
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

interface PauseProps {
  run: Run
  settings: Settings
  /** The tutorial says what leaving it means, in place of a run's words. */
  tutorial?: string
  onResume: () => void
  onQuit: () => void
}

export function Pause({ run, settings, tutorial, onResume, onQuit }: PauseProps) {
  const stats = statIds.filter((id) => run.stats[id] > 0)
  const slash = slashLevel(run.grade)
  return (
    <Panel title="Paused" onEscape={onResume} look="wide">
      <div className="mt-5 flex flex-wrap gap-3">
        <button type="button" className="button button-primary" onClick={onResume}>
          <Sign id="play" />
          Resume
        </button>
        <button type="button" className="button" onClick={onQuit}>
          <Sign id="leave" />
          {tutorial ? 'Leave the tutorial' : 'Leave the trial'}
        </button>
      </div>
      <p className="mt-3 text-sm text-muted">{tutorial ?? `Playing on ${difficulties[run.difficulty].name}. If you leave, you can continue later from the start of level ${run.level}.`}</p>
      <div className="mt-5 grid gap-x-12 gap-y-6 md:grid-cols-2">
        <Controls blade={run.blade} keys={settings.keys} onKeys={settings.onKeys} />
        <div>
          <h3 className="text-2xl">Your blade</h3>
          <p className="trial-held mt-2 mb-5">
            <Sign id={`passive-${run.blade}`} />
            <strong className="text-accent">{kits[run.blade].passive.name}.</strong> <span className="text-muted">{kits[run.blade].passive.does}</span>
          </p>
          <h3 className="text-2xl">Your techniques</h3>
          <p className="mt-1 text-muted">The three techniques go up together, on every {SKILL_EVERY}th level of your own. The normal attack goes up on every {SLASH_EVERY}nd, and is at its usual strength from level 3. Techniques at level {SKILL_CAP} also give you {masteredText(run.blade)}. {regenText(run.blade, run.grade)}</p>
          <ul className="trial-held mt-2 mb-5">
            <li>
              <Sign id="slash" />
              <strong>Normal attack</strong>{' '}
              <span className="text-muted">
                {slash === 0 ? 'first form' : `level ${slash} of ${SLASH_CAP}`}. {chargeText(run.blade, slash, run.evo)}
              </span>
            </li>
            {kitWith(run.blade, run.realms).abilities.map((ability, i) => (
              <li key={ability.name}>
                <Sign id={techniqueSign(run.blade, i as Slot)} />
                <strong>{ability.name}</strong> <span className="text-muted">level {run.skills[i as Slot]} of {SKILL_CAP}</span>
              </li>
            ))}
          </ul>
          <h3 className="text-2xl">Your cards</h3>
          {run.techniques.length + run.realms.length + stats.length === 0 ? (
            <p className="mt-2 text-muted">None yet. You choose one on every {CARD_EVERY}th level of your own.</p>
          ) : (
            <ul className="trial-held mt-2">
              {run.realms.map((id) => (
                <li key={id}>
                  <Sign id={looksOf({ type: 'realm', id }).sign} />
                  <strong className="text-accent">{realmCard(id).name}.</strong> <span className="text-muted">
                    Your {slotNames[slotOf(id)]}. {realmCard(id).does}
                    {run.blade !== 'magatsumi' && ` Also ${awakenedText}.`} Made for {realmCard(id).pairs.map((pair) => techniqueCards[pair].name).join(' and ')}, each of which has it ready {sooner} sooner.
                  </span>
                </li>
              ))}
              {run.techniques.map((id) => (
                <li key={id}>
                  <Sign id={looksOf({ type: 'technique', id }).sign} />
                  <strong>
                    {techniqueCards[id].name}
                    {copiesOf(run, id) > 1 && ` ×${copiesOf(run, id)}`}.
                  </strong>{' '}
                  <span className="text-muted">
                    {cardText(id, copiesOf(run, id), run.blade)}
                    {techniqueCards[id].extras.map((extra, i) => copiesOf(run, id) >= CARD_EXTRAS[i]! && ` ${extras[extra]}`)}
                  </span>
                </li>
              ))}
              {stats.map((id) => (
                <li key={id} className="text-muted">
                  <Sign id={looksOf({ type: 'stat', id }).sign} />
                  {statCards[id].name} ×{run.stats[id]}
                </li>
              ))}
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

export function Over({ run, best, tape, testing = false, onAgain, onLeave }: { run: Run; best: boolean; tape: Tape | null; testing?: boolean; onAgain: () => void; onLeave: () => void }) {
  return (
    <Panel title={best ? 'Your best trial yet' : 'The trial ends here'}>
      <p className="mt-2 text-muted">
        {bladeNames[run.blade]} on {difficulties[run.difficulty].name}, your level {run.grade}
      </p>
      <dl className="trial-totals">
        {([
          ['Score', run.score, 'score'],
          ['Levels cleared', run.level - 1, 'realm'],
          ['Enemies defeated', run.beaten, 'slash'],
          ['Bosses defeated', run.bosses, 'foe'],
          ['Longest combo', run.bestCombo, 'card-unbroken'],
          ['Total damage', run.damage, 'damage'],
        ] as const).map(([name, value, sign]) => (
          <div key={name}>
            <dt>
              <Sign id={sign} />
              {name}
            </dt>
            <dd>{value.toLocaleString('en')}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-7 flex flex-wrap gap-3">
        <button type="button" className="button button-primary" onClick={onAgain}>
          <Sign id="again" />
          Try again
        </button>
        <button type="button" className="button" onClick={onLeave}>
          <Sign id="blades" />
          {testing ? 'Change the setup' : 'Choose another blade'}
        </button>
      </div>
      {!testing && boardEnabled && run.score > 0 && (tape ? <PostScore tape={tape} /> : <p className="mt-5 text-sm text-muted">This run started before the game could record it, so it can’t go on the leaderboard.</p>)}
    </Panel>
  )
}
