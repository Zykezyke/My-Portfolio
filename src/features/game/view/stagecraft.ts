import { clamp, lerp } from '../../../powers/kit'
import { CLAIMS } from '../rules/foes'
import type { Foe } from '../sim/types'
import type { Effects } from './effects'
import { WING } from './peerless'

/* What The Peerless One is surrounded by, drawn again for every frame. */

const smooth = (k: number) => k * k * (3 - 2 * k)

/** The great wings behind him. `open` is how far they are spread, 0 to 1. In a fight they are further back than whatever warns of an attack. */
export const drawWings = (fx: Pick<Effects, 'add'>, x: number, y: number, open: number, size: number, alpha: number, clock: number, depth = 8.2) => {
  if (open <= 0 || alpha <= 0) return
  const beat = Math.sin(clock * 1.7)
  const spread = smooth(open) * (0.93 + 0.07 * beat)
  for (const way of [-1, 1])
    fx.add({
      key: 'px-wing', x: x + way * 4 * size, y, life: 0, from: size, wide: Math.max(0.02, spread), tall: 0.55 + 0.45 * smooth(open), alpha, fade: 1,
      rotate: way * (0.05 - beat * 0.03 - (1 - open) * 0.5), flip: way < 0, originX: way < 0 ? 1 - WING.x / WING.w : WING.x / WING.w, originY: WING.y / WING.h, depth,
    })
  fx.add({ key: 'px-body', x, y: y + 6 * size, life: 0, from: size * 0.9, alpha, fade: 1, depth: depth + 0.1 })
}

/** Where his blade is while nobody holds it: before him, or on its way through a cut. `t` is how long it has been at what it does. */
export const drawFloating = (fx: Effects, foe: Foe, t: number, x: number, y: number, clock: number, rises: number, hold: { x: number; y: number; angle: number } | null) => {
  const { face } = foe
  const bob = Math.sin(clock * 2.1) * 5
  const front = x + face * 50
  const high = y - 70 + bob
  const put = (key: string, bx: number, by: number, angle: number, alpha = 1, size = 0.8) => fx.add({ key, x: bx, y: by, life: 0, from: size, tall: face, alpha, fade: 1, rotate: angle, depth: 12.1 })
  /** How it hangs in the air before him: straight down. */
  const DOWN = Math.PI / 2
  /** Angles are for facing right, and mirrored otherwise. */
  const turned = (angle: number) => (face > 0 ? angle : Math.PI - angle)
  const changing = foe.state === 'rise' ? clamp(t / rises) : 1

  if (foe.phase === 0 || foe.state === 'dead') {
    // Upright in its sheath, turning a little when he calls on it
    const called = foe.state === 'windup' || foe.state === 'strike' ? 0.22 * Math.sin(clock * 16) : 0
    return put('px-sheathed', front, high, Math.PI / 2 + called, foe.state === 'dead' ? Math.max(0, 1 - t / 40) : 1)
  }
  if (foe.phase === 1 && changing < 1) {
    // The sheath slides off the point and drops away
    const out = smooth(clamp((changing - 0.3) / 0.5))
    put('px-drawn', front, high - out * 14, DOWN)
    if (out < 1 || changing < 0.95) put('px-sheathed', front - face * out * 12, high + out * 96, DOWN, 1 - clamp((changing - 0.6) / 0.35))
    return
  }
  if (foe.phase === 2) {
    // Into his hand
    if (foe.state !== 'rise' || t > CLAIMS.at) return
    const k = smooth(clamp((t / CLAIMS.at - 0.6) / 0.4))
    const to = hold ?? { x: front, y: high - 14, angle: DOWN }
    return put('px-drawn', lerp(front, to.x, k), lerp(high - 14, to.y, k), turned(lerp(DOWN, to.angle, k)))
  }

  const move = foe.moves[foe.move]!
  const [wind, hit] = [foe.state === 'windup' ? clamp(t / move.windup) : 1, foe.state === 'strike' ? clamp(t / move.active) : 1]
  const busy = foe.state === 'windup' || foe.state === 'strike' || (foe.state === 'recover' && t < 10)
  if (busy && move.kind === 'cut') {
    // It swings round a point before him, further out than an arm would reach
    const up = foe.move % 2 === 0
    const [from, to] = up ? [0.95, -1.5] : [-2.1, 0.6]
    const angle = foe.state === 'windup' ? lerp(up ? DOWN : DOWN - Math.PI * 2, from, smooth(wind)) : lerp(from, to, smooth(hit))
    const far = foe.state === 'windup' ? lerp(24, 40, wind) : 112
    return put('px-drawn', x + face * (18 + Math.cos(angle) * far), y - 58 + Math.sin(angle) * far * 0.8, turned(angle), 1, foe.state === 'windup' ? 0.8 : 1.05)
  }
  if (busy && move.kind === 'rush') return put('px-drawn', x + face * (foe.state === 'windup' ? 40 - 30 * wind : 96), y - 52, turned(0), 1, 0.95)
  // For everything else it turns about itself
  if (busy) return put('px-drawn', front, high - 24, turned(DOWN + clock * 13))
  put('px-drawn', front, high - 14, turned(DOWN + 0.05 * Math.sin(clock * 1.6)))
}
