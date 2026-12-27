import type { Blade } from '../../../content/sections.ts'
import { SLASH_CAP } from './growth.ts'
import type { Evo } from './pool.ts'

/* The charged attack: holding the slash button puts the sword away and gathers strength, and letting
   go spends it all on a cut that carries the player along, or on a whole flurry of them. The longer the hold, the harder and further. */

/** `draw` starts from the hip. `flash` holds the sheathed sword out in front, and is over before anyone has seen it.
    `flurry` is a dash up to the first enemy, and many quick thrusts from there. */
export type DrawStyle = 'draw' | 'flash' | 'flurry'

export interface Charge {
  style: DrawStyle
  /** Ticks to hold until it is full. */
  ticks: number
  /** How many times a normal attack it does when full. The least it does is one. */
  power: number
  /** How far it carries the player, barely charged and in full. */
  near: number
  far: number
  /** Units a tick on the way. A dash does 15. */
  speed: number
}

/** The damage of the normal attack that the charged one is measured by: the last cut of a combo. */
export const STRIKE = 20
/** Magatsumi's final form cuts twice, for these shares of the damage. */
export const REND = [0.95, 0.55] as const
/** Ticks of holding below which letting go does nothing, so a slow tap isn't one. */
export const LEAST = 10
/** How full it has to be to break ordinary arrows on its way. */
export const BREAKS = 0.75
/** The level of Enten's normal attack from which it draws like lightning, too. */
export const FLASH_FROM = 6

const draw = { style: 'draw', ticks: 170, power: 3.7, near: 110, far: 360, speed: 10 } as const
const flash = { style: 'flash', ticks: 108, power: 3.5, near: 200, far: 560, speed: 190 } as const
/** Koyoi's flurry: how many cuts, the ticks from one to the next, the share of the damage each does, and how far it steps each tick. */
export const FLURRY = { cuts: 5, every: 5, shares: [0.4, 0.18, 0.13, 0.1, 0.19], steps: 3.2 } as const
/** All its cuts together do two fifths more than Tobimune's one, whose blade hits a little harder. It dashes half as far as that one first, up to whoever is in the way. */
const flurry = { style: 'flurry', ticks: 156, power: 4.9, near: 100, far: 280, speed: 40 } as const
/** Magatsumi's, faster with every evolution of its garden. */
const THORN_SPEEDS = [13, 18, 27, 80] as const

/** The charged attack of a blade, at a level of its normal attack. */
export const chargeOf = (blade: Blade, level: number, evo: Evo = 0): Charge => {
  const own: Charge =
    blade === 'tobimune' || blade === 'kumeyuri' || (blade === 'enten' && level >= FLASH_FROM)
      ? blade === 'enten' ? { ...flash, power: 3.2 } : flash
      : blade === 'magatsumi'
        ? { ...draw, ticks: 126, power: 3.9, far: 420, speed: THORN_SPEEDS[evo] }
        : blade === 'koyoi'
          ? flurry
          : draw
  const grown = Math.min(SLASH_CAP, level)
  return { ...own, ticks: Math.round(own.ticks * (own.style === 'draw' ? DRAW_TIME : CHARGE_TIME)[grown]!), power: own.power * (1 + (own.style === 'flash' ? 0.06 : 0.1) * grown) }
}

/** A tenth less time with each level. Written out, since every machine has to agree on it. */
const CHARGE_TIME = [1, 0.9, 0.81, 0.729, 0.656, 0.59, 0.531, 0.478, 0.43, 0.387] as const
/** The heavier swords, which start from the hip, gain less. */
const DRAW_TIME = [1, 0.94, 0.885, 0.83, 0.78, 0.735, 0.69, 0.65, 0.61, 0.575] as const

const seconds = (ticks: number) => `${Math.round(ticks / 6) / 10}`
/** The same in one line, for the menu. */
export const chargeLine = (blade: Blade) => {
  const { style, ticks, power } = chargeOf(blade, 0)
  return `Hold, then let go to ${style === 'flash' ? 'cut across the field in a flash' : style === 'flurry' ? 'dash at the first enemy with a flurry of thrusts' : 'dash with one cut'}. Up to ${Math.round(power * 100)}% damage after ${seconds(ticks)} seconds.`
}
/** What holding the button does, for the player. */
export const chargeText = (blade: Blade, level: number, evo: Evo = 0) => {
  const { style, ticks, power } = chargeOf(blade, level, evo)
  const twice = blade === 'magatsumi' && evo === 3
  const what = style === 'flash' ? 'Hold it to hold the sheathed sword out in front, and let go to pass through everyone in an instant, right up to just behind the last of them.' : style === 'flurry' ? `Hold it to draw the blade back for a thrust, and let go to dash up to the first enemy and stab ${FLURRY.cuts} times. The last one throws back everyone in front of you.` : 'Hold it to sheathe the sword and gather strength, and let go to dash just past whoever is ahead with one cut.'
  return `${what} Hold a direction as you let go to aim it. Full after ${seconds(ticks)} seconds, ${twice ? `for two cuts of ${Math.round(power * REND[0] * 100)}% and ${Math.round(power * REND[1] * 100)}% damage` : `for ${Math.round(power * 100)}% damage${style === 'flurry' ? ' in all' : ''}`}.${blade === 'enten' && level < FLASH_FROM ? ` From level ${FLASH_FROM} it takes about a second and goes much further.` : ''}${blade === 'magatsumi' && !twice ? ' It gets faster every time your garden evolves, and in its final form cuts twice.' : ''}`
}
