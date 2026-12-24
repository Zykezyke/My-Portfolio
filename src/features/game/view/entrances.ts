import { clamp } from '../../../powers/kit'
import type { BossId } from '../rules/foes'

/* How each boss comes on, over the ticks of its introduction. Only where it is drawn changes: the fight
   itself has it standing in its place from the start. */

export interface Entrance {
  dx: number
  /** Up is positive. */
  dy: number
  alpha: number
  /** Moving, so it is drawn walking or lunging. */
  strip: 'idle' | 'walk' | 'windup' | 'strike'
}

const smooth = (k: number) => k * k * (3 - 2 * k)
const between = (t: number, from: number, to: number) => clamp((t - from) / (to - from))

/** Ticks at which something is felt: a landing, a step, a cut. */
export const beats: Record<BossId, readonly number[]> = {
  lantern: [72],
  reed: [58, 84],
  bell: [72],
  abbot: [72],
  kite: [112],
  mask: [36, 56, 76],
  gate: [36, 58, 80, 102],
  shadow: [156],
}

export const entrance = (id: BossId, t: number, lasts: number): Entrance => {
  const ready = t > lasts - 46
  const here: Entrance = { dx: 0, dy: 0, alpha: 1, strip: ready ? 'windup' : 'idle' }
  switch (id) {
    case 'reed':
      // Through from one side to the other, and back to its place
      if (t < 48) return { ...here, alpha: 0 }
      if (t < 58) return { ...here, dx: 760 - 1040 * between(t, 48, 58), strip: 'strike' }
      if (t < 76) return { ...here, dx: -280 }
      if (t < 84) return { ...here, dx: -280 + 280 * between(t, 76, 84), strip: 'strike' }
      return here
    case 'bell':
      return t < 72 ? { ...here, dy: 640 * (1 - between(t, 48, 72) ** 2), alpha: t < 48 ? 0 : 1, strip: 'windup' } : here
    case 'kite':
      return t < 112 ? { ...here, dx: Math.sin(t * 0.07) * 90 * (1 - between(t, 60, 112)), dy: 470 * (1 - smooth(between(t, 28, 112))), strip: 'windup' } : here
    case 'mask': {
      const spot = t < 36 ? 0 : t < 56 ? 1 : t < 76 ? 2 : 3
      return { ...here, dx: [0, -250, 190, 0][spot]!, alpha: spot === 0 ? 0 : spot === 3 ? 1 : 1 - between(t, 36 + (spot - 1) * 20 + 12, 36 + spot * 20) }
    }
    case 'gate': {
      const steps = beats.gate.filter((at) => t >= at).length
      const last = steps ? beats.gate[steps - 1]! : 14
      const now = steps + (steps < 4 ? smooth(between(t, last + 6, beats.gate[steps]!)) : 0)
      return { ...here, dx: 560 * (1 - now / 4), strip: steps < 4 ? 'walk' : here.strip }
    }
    case 'lantern':
    case 'abbot':
      return { ...here, alpha: between(t, 52, 84) }
    case 'shadow':
      return { ...here, strip: 'idle' }
  }
}
