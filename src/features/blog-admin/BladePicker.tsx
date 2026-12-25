import { Sword } from '../../components/blades/Sword'
import { bladeNames, type Blade } from '../../content/sections'

const powers: Record<Blade, string> = { enten: 'Goldfish', kuregumo: 'Storm', tobimune: 'Birds and fire', kumeyuri: 'Banquet', koyoi: 'Lily and mimosa', magatsumi: 'Insects and flowers' }

/** The one blade a post wears, chosen by its hilt. */
export function BladePicker({ blade, onChoose }: { blade: Blade; onChoose: (blade: Blade) => void }) {
  return (
    <fieldset className="mt-8" aria-describedby="blade-hint">
      <legend className="font-semibold">Blade</legend>
      <p id="blade-hint" className="hint">
        Each post wears one blade. It sets the opening, the moving artwork, the sword and the colors. Preview shows them.
      </p>
      <div className="blade-picker">
        {(Object.keys(powers) as Blade[]).map((value) => (
          <label key={value} data-blade={value} className="blade-card">
            <Sword blade={value} length={1200} frame={760} className="block w-full" />
            <span className="flex items-center gap-2 font-semibold">
              <input type="radio" name="blade" className="size-4 accent-accent" checked={blade === value} onChange={() => onChoose(value)} aria-label={bladeNames[value]} aria-describedby={`power-${value}`} />
              {bladeNames[value]}
            </span>
            <span id={`power-${value}`} className="hint">
              {powers[value]}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
