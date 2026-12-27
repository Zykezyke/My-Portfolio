import { Speaker } from '../../sound/SoundToggle'
import type { Keys } from './controls'
import type { Settings } from './Panels'
import { statCards, statIds, techniqueCards, type Card } from './rules/cards'
import { ranks } from './rules/combo'
import { CARD_EVERY, gaugeOf, SKILL_EVERY, SLASH_EVERY, slashLevel } from './rules/growth'
import { RIFT_OMEN } from './rules/foes'
import { POISE } from './rules/parry'
import { ECLOSION, EVOLVES, POOL_CAP } from './rules/pool'
import { kitWith, realmCard, type Slot } from './rules/realms'
import { looksOf, Sign, techniqueSign } from './Signs'
import { ALL_BUTTONS, DASH, DOWN, JUMP, LEFT, PARRY, PRIMARY, RIGHT, SECONDARY, SLASH, SPECIAL, UP, type Run } from './sim/types'
import { copiesOf } from './sim/world'
import type { Hud } from './view/start'

/* What lies over a fight: health, score, combo and boss, and the buttons. Runs and the tutorial share it. */

interface FightHudProps {
  run: Run
  hud: Hud
  settings: Settings
  onPause: () => void
  touch: Touch
  /** The tutorial has no levels and no score, and says this instead. */
  instead?: string
}

export function FightHud({ run, hud, settings, onPause, touch, instead }: FightHudProps) {
  const rank = ranks[hud.rank]!
  return (
    <>
      <div className="trial-hud">
        <div className="trial-health">
          <p key={hud.grade} className="trial-grade">
            <span className="sr-only">Your level </span>
            <span>{hud.grade}</span>
          </p>
          <div className="trial-plate">
            <div className="trial-bar" data-low={hud.hp < hud.maxHp * 0.3}>
              <progress aria-label="Health" value={hud.hp} max={hud.maxHp} />
              <span>
                {hud.hp} / {hud.maxHp}
              </span>
            </div>
            {hud.life ? (
              <div className="trial-life" data-evo={hud.life.evo} data-open={hud.life.open}>
                <progress aria-label={`Life pool, stage ${hud.life.evo + 1} of 4`} value={hud.life.pool} max={hud.life.evo === 3 ? POOL_CAP : EVOLVES[2]} />
                {/* Fully grown, the bar starts over with room for all it can still hold */}
                {hud.life.evo < 3 && EVOLVES.slice(0, 2).map((at, i) => (
                  <i key={at} data-met={hud.life!.evo > i} style={{ left: `${(at / EVOLVES[2]) * 100}%` }} aria-hidden="true" />
                ))}
                <span>{hud.life.pool.toLocaleString('en')}</span>
              </div>
            ) : (
              <progress className="trial-gauge" aria-label="Special gauge" data-full={hud.gauge >= gaugeOf(run.blade)} value={hud.gauge} max={100} />
            )}
            <progress className="trial-learned" aria-label="Experience" value={hud.learned} max={1} />
          </div>
          <Deck run={run} />
          {hud.poise > 0 && (
            <div className="trial-poise" data-full={hud.poise === POISE.most || undefined}>
              <p key={hud.poise}>
                <span className="sr-only">
                  Parries in a row: {hud.poise} of {POISE.most}
                </span>
                {Array.from({ length: POISE.most }, (_, i) => (
                  <i key={i} data-on={i < hud.poise || undefined} aria-hidden="true" />
                ))}
              </p>
              <progress aria-label="Time left of the parry strength" value={hud.poiseLeft} max={1} />
            </div>
          )}
        </div>
        <div className="trial-tally">
          <p className="trial-level">{instead ?? `Level ${hud.level}`}</p>
          {instead === undefined && (
            <p className="trial-score">
              <span className="sr-only">Score </span>
              {hud.score.toLocaleString('en')}
            </p>
          )}
        </div>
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
        <button type="button" className="trial-pause" onClick={onPause} aria-label="Pause">
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path d="M5 3h3.5v14H5zM11.5 3H15v14h-3.5z" fill="currentColor" />
          </svg>
        </button>
      </div>
      {hud.boss && !hud.intro && (
        <div className="trial-boss" data-sealed={hud.boss.sealed} data-big={hud.boss.big}>
          <p>{hud.boss.name}</p>
          <div>
            <progress aria-label={`${hud.boss.name}’s health`} value={hud.boss.hp} max={hud.boss.maxHp} />
            <span>
              <b>{hud.boss.hp.toLocaleString('en')}</b> / {hud.boss.maxHp.toLocaleString('en')}
            </span>
          </div>
          {hud.boss.sealed && <p className="trial-sealed">Protected. Break what it’s tied to.</p>}
          {hud.boss.doom !== null && (
            <p className="trial-doom" data-near={hud.boss.doom <= RIFT_OMEN || undefined}>
              <Sign id="eclosion" />
              {ECLOSION.name} in <b>{hud.boss.doom}</b>
              <span className="sr-only"> seconds.</span>
              <small>Takes {Math.round(hud.boss.takes * 100)}% of your health</small>
            </p>
          )}
        </div>
      )}
      {hud.boss?.doom && hud.boss.doom <= RIFT_OMEN && hud.boss.doom > RIFT_OMEN - 3 && !hud.cutting && (
        <p className="trial-omen" role="alert">
          <Sign id="eclosion" />
          {ECLOSION.name} in {RIFT_OMEN} seconds
          <span>Hurt him to weaken it</span>
        </p>
      )}
      <div className="trial-bars" data-shut={hud.cutting || undefined} aria-hidden="true" />
      {hud.combo > 2 && (
        <div className="trial-combo" data-rank={rank.name}>
          <p key={rank.name} className="trial-rank">
            <span className="sr-only">Combo rank </span>
            {rank.name}
          </p>
          <p className="trial-hits">
            <strong key={hud.combo}>{hud.combo}</strong> hits
          </p>
          {instead === undefined && <p className="trial-times">Score ×{Number(hud.times.toFixed(2))}</p>}
          <progress aria-label="Time left to land the next hit" value={hud.comboLeft} max={1} />
        </div>
      )}
      {hud.lost > 0 && hud.combo <= 2 && (
        <p key={`lost ${hud.lost}`} className="trial-lost">
          Combo lost
        </p>
      )}
      {hud.grown > 0 && (
        <p key={`grown ${hud.grown}`} className="trial-grown">
          Level up
          {hud.grade % SLASH_EVERY === 0 && slashLevel(hud.grade) > slashLevel(hud.grade - 1) && <span>Normal attack stronger</span>}
          {(hud.grade - 1) % SKILL_EVERY === 0 && <span>Techniques stronger</span>}
          {hud.grade % CARD_EVERY === 0 && <span>A card is waiting</span>}
        </p>
      )}
      {hud.intro && (
        <div
          className="trial-scene"
          data-special={hud.intro.special}
          onPointerDown={() => touch(SLASH, true)}
          onPointerUp={() => touch(SLASH, false)}
          onPointerCancel={() => touch(SLASH, false)}
        >
          {hud.intro.shown && (
            <p className="trial-title">
              <span>{hud.intro.title}</span> {hud.intro.name}
            </p>
          )}
          <p className="trial-skip">
            <span className="trial-by-key">Slash or jump to skip</span>
            <span className="trial-by-touch">Tap to skip</span>
          </p>
        </div>
      )}
      {hud.realm && (
        <p key={hud.realm} className="trial-realm">
          <span>Awakened</span> {hud.realm}
        </p>
      )}
      {hud.phase === 'open' && (
        <p className="trial-go">
          Go right <Sign id="dash" />
        </p>
      )}
    </>
  )
}

export type Touch = (button: number, down: boolean) => void

/** How far the joystick's knob moves, out of the 120 its picture is wide. */
const STICK = 32
const ways = { up: UP, right: RIGHT, down: DOWN, left: LEFT } as const

/** What the run has gathered so far, as a row of small signs. */
function Deck({ run }: { run: Run }) {
  const held: { card: Card; name: string; copies: number }[] = [
    ...run.realms.map((id) => ({ card: { type: 'realm' as const, id }, name: realmCard(id).name, copies: 1 })),
    ...run.techniques.map((id) => ({ card: { type: 'technique' as const, id }, name: techniqueCards[id].name, copies: copiesOf(run, id) })),
    ...statIds.filter((id) => run.stats[id] > 0).map((id) => ({ card: { type: 'stat' as const, id }, name: statCards[id].name, copies: run.stats[id] })),
  ]
  if (held.length === 0) return null
  return (
    <ul className="trial-deck" aria-label="Your cards">
      {held.map(({ card, name, copies }) => (
        <li key={card.id} data-type={card.type} data-tone={looksOf(card).tone}>
          <Sign id={looksOf(card).sign} />
          <span className="sr-only">{name}</span>
          {copies > 1 && <b>{copies}</b>}
        </li>
      ))}
    </ul>
  )
}

interface ButtonsProps {
  run: Run
  level: number
  slash: number
  hud: Hud | null
  keys: Keys
  touch: Touch
  /** The tutorial: the buttons that do something yet, and those to press now. */
  unlocked?: number
  press?: number
}

/** The techniques with their cooldowns, which are also the buttons on touch screens. */
export function Buttons({ run, level, slash, hud, keys, touch, unlocked = ALL_BUTTONS, press = 0 }: ButtonsProps) {
  const hold = (button: number) => ({
    'data-locked': !(unlocked & button) || undefined,
    'data-press': (press & button) > 0 || undefined,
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
  // A joystick: the knob follows the thumb, which can slide beyond its ring
  const steer = (event: React.PointerEvent<HTMLElement>) => {
    const pad = event.currentTarget
    if (event.type === 'pointerdown') pad.setPointerCapture(event.pointerId)
    else if (!pad.hasPointerCapture(event.pointerId)) return
    const { left, top, width, height } = pad.getBoundingClientRect()
    const [x, y] = [(event.clientX - left) / width - 0.5, (event.clientY - top) / height - 0.5]
    const far = Math.hypot(x, y)
    // Eight ways, with a little more room for straight ahead. Up and down take a firmer push, so nobody crouches by accident
    const across = far > 0.09 && Math.abs(x) > far * 0.36 ? Math.sign(x) : 0
    const along = far > 0.16 && Math.abs(y) > far * 0.45 ? Math.sign(y) : 0
    const out = Math.min(1, STICK / 120 / (far || 1)) * 120
    pad.style.setProperty('--stick-x', `${x * out}px`)
    pad.style.setProperty('--stick-y', `${y * out}px`)
    for (const [button, on, name] of [[LEFT, across < 0, 'left'], [RIGHT, across > 0, 'right'], [UP, along < 0, 'up'], [DOWN, along > 0, 'down']] as const) {
      touch(button, on)
      pad.toggleAttribute(`data-${name}`, on)
    }
  }
  const letGo = (event: React.PointerEvent<HTMLElement>) => {
    for (const name of ['left', 'right', 'up', 'down']) event.currentTarget.removeAttribute(`data-${name}`)
    for (const name of ['--stick-x', '--stick-y']) event.currentTarget.style.removeProperty(name)
    touch(LEFT | RIGHT | UP | DOWN, false)
  }
  // Fully grown, Thornswarm's garden never closes, and its button calls something else
  const last = hud?.life?.evo === 3
  const left = [hud?.cooldowns[0] ?? 0, hud?.cooldowns[1] ?? 0, last ? hud!.life!.rests : hud?.life ? (hud.life.pool > 0 ? 0 : 1) : Math.max(0, 1 - (hud?.gauge ?? 0) / gaugeOf(run.blade))]
  const open = !last && hud?.life?.open
  return (
    <div className="trial-controls">
      <div className="trial-pad" aria-hidden="true" onPointerDown={steer} onPointerMove={steer} onPointerUp={letGo} onPointerCancel={letGo} onContextMenu={(event) => event.preventDefault()}>
        <svg viewBox="0 0 120 120">
          <circle className="trial-ring" cx="60" cy="60" r="55" />
          {(['up', 'right', 'down', 'left'] as const).map((way, i) => (
            <g key={way} className={`trial-way trial-way-${way}`} data-locked={!(unlocked & ways[way]) || undefined} data-press={(press & ways[way]) > 0 || undefined} transform={`rotate(${i * 90} 60 60)`}>
              <path d="M52 18 L60 10 L68 18" />
            </g>
          ))}
          <circle className="trial-knob" cx="60" cy="60" r="25" />
        </svg>
      </div>
      <ul className="trial-skills">
        {kitWith(run.blade, run.realms).abilities.map((ability, i) => {
          const [key, button] = ([[keys.primary, PRIMARY], [keys.secondary, SECONDARY], [keys.special, SPECIAL]] as const)[i]!
          const grown = i === 2 && last
          const ready = left[i]! <= 0 && !(grown && hud!.life!.pool < ECLOSION.costs)
          return (
            <li key={ability.name}>
              <button type="button" tabIndex={-1} className="trial-skill" data-ready={ready} data-realm={ability.realm && !grown} data-slot={i} data-open={(i === 2 && open) || undefined} style={{ '--full': 1 - left[i]! } as React.CSSProperties} {...hold(button)}>
                <progress aria-hidden="true" value={1 - left[i]!} max={1} />
                <kbd>{key.label}</kbd>
                <Sign id={grown ? 'eclosion' : techniqueSign(run.blade, i as Slot)} />
                <span>{grown ? ECLOSION.name : ability.name}</span>
                {level > 1 && (
                  <b>
                    <span className="sr-only">level </span>
                    {level}
                  </b>
                )}
                {ability.realm && !grown && <span className="sr-only">, Awakened</span>}
                {i === 2 && open && <small>Open</small>}
                <span className="sr-only">{ready ? ' ready' : ' not ready'}</span>
              </button>
            </li>
          )
        })}
        {/* On touch screens it is the largest of the round ones instead */}
        <li className="trial-plain">
          <button type="button" tabIndex={-1} className="trial-skill" data-ready="true" {...hold(SLASH)}>
            <progress aria-hidden="true" value={hud?.charge ?? 0} max={1} />
            <kbd>{keys.slash.label}</kbd>
            <Sign id="slash" />
            <span>Slash</span>
            {slash > 0 && (
              <b>
                <span className="sr-only">level </span>
                {slash}
              </b>
            )}
          </button>
        </li>
      </ul>
      <div className="trial-acts" aria-hidden="true">
        <button type="button" tabIndex={-1} data-act="parry" {...hold(PARRY)}><Sign id="parry" /></button>
        <button type="button" tabIndex={-1} data-act="dash" {...hold(DASH)}><Sign id="dash" /></button>
        <button type="button" tabIndex={-1} data-act="jump" {...hold(JUMP)}><Sign id="jump" /></button>
        <button type="button" tabIndex={-1} data-act="slash" {...hold(SLASH)}><Sign id="slash" /></button>
      </div>
    </div>
  )
}
