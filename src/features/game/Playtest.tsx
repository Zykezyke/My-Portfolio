import { Header } from '../../components/Header'
import { bladeNames, type Blade } from '../../content/sections'
import { newSeed } from './Play'
import { HIS, levels, stages, tested, testRun, type Setup } from './playtest'
import { difficulties, difficultyIds } from './rules/difficulty'
import { bosses } from './rules/foes'
import { kits } from './rules/blades'
import { realmCard, realmsOf, slotOf, slots, type RealmId } from './rules/realms'
import { Sign, techniqueSign } from './Signs'
import type { Run } from './sim/types'

const usual: Setup = { blade: tested[0]!, level: stages[0]!.level, difficulty: 'steady', stage: 0, phase: 0, realms: [], cards: true }

interface ChoiceProps<T extends string | number> {
  legend: string
  name: string
  options: readonly { value: T; label: string; does?: string }[]
  value: T
  onPick: (value: T) => void
}

/** One row of the setup. */
function Choice<T extends string | number>({ legend, name, options, value, onPick }: ChoiceProps<T>) {
  const does = options.find((option) => option.value === value)?.does
  return (
    <fieldset className="playtest-choice">
      <legend>{legend}</legend>
      <div>
        {options.map((option) => (
          <label key={option.value}>
            <input type="radio" name={name} checked={option.value === value} onChange={() => onPick(option.value)} />
            <span>{option.label}</span>
          </label>
        ))}
      </div>
      {does && <p aria-live="polite">{does}</p>}
    </fieldset>
  )
}

/** Starts a fight at any point of a run, with any awakenings. Only in test copies of the site, and nothing of it is saved or posted. */
export default function Playtest({ setup: given, onSetup, onStart }: { setup: Setup | null; onSetup: (setup: Setup) => void; onStart: (make: () => Run) => void }) {
  const setup = given ?? usual
  const change = (part: Partial<Setup>) => onSetup({ ...setup, ...part })
  const { blade, level, difficulty, stage, phase, realms, cards, echo = 0 } = setup
  const awaken = (slot: number, id: RealmId | '') => change({ realms: [...realms.filter((one) => slotOf(one) !== slot), ...(id ? [id] : [])] })
  return (
    <>
      <Header page="/trial" />
      <main id="main" tabIndex={-1} className="wrap playtest" data-blade={blade}>
        <h1 className="font-display font-black">Playtest {bladeNames[blade]}</h1>
        <p>Pick where the run stands, then fight. Pause and quit to come back here. Nothing here is saved or counts for the leaderboard.</p>
        {tested.length > 1 && <Choice<Blade> legend="Blade" name="blade" options={tested.map((id) => ({ value: id, label: bladeNames[id] }))} value={blade} onPick={(next) => change({ blade: next, realms: [] })} />}
        {blade === 'magatsumi' && (
          <Choice legend="Life pool" name="stage" options={stages.map(({ name }, i) => ({ value: i, label: name }))} value={stage} onPick={(next) => change({ stage: next, level: stages[next]!.level })} />
        )}
        {slots.map((slot) => (
          <Choice<RealmId | ''>
            key={slot}
            legend={kits[blade].abilities[slot].name}
            name={`technique-${slot}`}
            options={[
              { value: '', label: 'Not awakened', does: kits[blade].abilities[slot].does },
              ...realmsOf(blade)
                .filter((id) => slotOf(id) === slot)
                .map((id) => ({ value: id, label: realmCard(id).title || 'Awakened', does: realmCard(id).does })),
            ]}
            value={realms.find((id) => slotOf(id) === slot) ?? ''}
            onPick={(id) => awaken(slot, id)}
          />
        ))}
        <Choice legend="Level" name="level" options={levels.map((value) => ({ value, label: value === 10 || value === 20 ? `${value}, boss` : value === HIS ? `${value}, The Peerless One` : `${value}` }))} value={level} onPick={(next) => change({ level: next })} />
        {level === HIS && <Choice legend="The Peerless One’s phase" name="phase" options={bosses.shadow.phases.map((_, i) => ({ value: i, label: ['First', 'Second', 'Third'][i]! }))} value={phase} onPick={(next) => change({ phase: next })} />}
        <Choice legend="Other cards" name="cards" options={[{ value: 1, label: 'As many as usual', does: 'Dealt at random, as many as players hold by that level.' }, { value: 0, label: 'None' }]} value={cards ? 1 : 0} onPick={(next) => change({ cards: next === 1 })} />
        <Choice legend="Echo" name="echo" options={[{ value: 0, label: 'As dealt' }, { value: 1, label: 'One' }, { value: 4, label: 'Four', does: 'The first technique repeats at 70% strength, and a third more once techniques are at level 6.' }]} value={echo} onPick={(next) => change({ echo: next })} />
        <Choice legend="Difficulty" name="difficulty" options={difficultyIds.map((value) => ({ value, label: difficulties[value].name }))} value={difficulty} onPick={(next) => change({ difficulty: next })} />
        <button type="button" className="button button-primary" onClick={() => onStart(() => testRun(setup, newSeed()))}>
          <Sign id={techniqueSign(blade, 0)} />
          Start the fight
        </button>
      </main>
    </>
  )
}
