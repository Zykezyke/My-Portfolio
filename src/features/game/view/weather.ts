import type { GameObjects } from 'phaser'
import type { Mood } from '../rules/levels'

/* What is in the air over a fight: rain, snow, mist, falling leaves or fireflies. It is worked out from the
   clock alone, stays thin, and lies behind the fighters apart from a few drops. */

interface View {
  x: number
  y: number
  width: number
  height: number
}

/** `share` is how much of it to show, 0 to 1. */
export const drawWeather = (g: GameObjects.Graphics, mood: Mood, snowy: boolean, clock: number, view: View, share: number) => {
  const floor = Math.min(0, view.y + view.height)
  const each = (count: number, draw: (i: number, a: number, b: number) => void) => {
    for (let i = 0; i < Math.round(count * share); i++) draw(i, ((i * 61) % 211) / 211, ((i * 83) % 197) / 197)
  }
  /** A place that drifts through the view and comes back in on the other side, however the camera moves. */
  const across = (at: number, pace: number, lane: number) => {
    const wide = view.width + 80
    const x = lane * wide * 3 + at * pace - view.x * 0.4
    return view.x - 40 + (((x % wide) + wide) % wide)
  }
  if (snowy)
    each(60, (i, a, b) => {
      const fall = (clock * (0.07 + (i % 5) * 0.018) + b) % 1
      g.fillStyle(0xf2f7fa, 0.35 + (i % 3) * 0.18).fillCircle(across(clock, -16 - (i % 4) * 9, a) + Math.sin(clock * 1.3 + i) * 12, view.y + fall * (floor - view.y), 1.3 + (i % 4) * 0.7)
    })
  else if (mood === 'rain')
    each(70, (i, a, b) => {
      const fall = (clock * (1.5 + (i % 5) * 0.2) + b) % 1
      const [x, y, long] = [across(clock, 0, a) - fall * 60, view.y - 40 + fall * (floor - view.y + 40), 20 + (i % 4) * 9]
      g.lineStyle(i % 3 ? 1.2 : 2, 0xa9c9de, i % 3 ? 0.26 : 0.42).lineBetween(x, y, x - long * 0.15, y + long)
      if (fall > 0.94) g.lineStyle(1.3, 0xd2e6f0, 0.4).strokeEllipse(x, (i % 6) * 6, 160 * (fall - 0.92), 4)
    })
  else if (mood === 'night')
    each(20, (i, a, b) => {
      const glow = 0.5 + 0.5 * Math.sin(clock * (1 + (i % 3) * 0.4) + i * 2)
      const [x, y] = [across(clock, 7 - (i % 5) * 4, a) + Math.sin(clock * 0.7 + i) * 24, floor - 20 - b * 230 + Math.cos(clock * 0.9 + i * 2) * 14]
      g.fillStyle(0xf0dc8a, 0.13 * glow).fillCircle(x, y, 9).fillStyle(0xfbf0bd, 0.85 * glow).fillCircle(x, y, 1.9)
    })
  else if (mood === 'mist')
    each(7, (i, a) => {
      const wide = 420 + (i % 3) * 160
      g.fillStyle(0xc6d2d2, 0.05).fillEllipse(across(clock, 12 + (i % 3) * 7, a), floor - 26 - (i % 4) * 44, wide, 70).fillEllipse(across(clock, 12 + (i % 3) * 7, a) + 60, floor - 34 - (i % 4) * 44, wide * 0.6, 44)
    })
  else
    // Leaves at dusk, seeds in the light of the day
    each(mood === 'dusk' ? 22 : 16, (i, a, b) => {
      const fall = (clock * (0.05 + (i % 4) * 0.016) + b) % 1
      const [x, y, turn] = [across(clock, -34 - (i % 3) * 18, a), view.y + fall * (floor - view.y) + Math.sin(clock * 1.6 + i) * 10, clock * 1.8 + i]
      if (mood === 'dusk') g.fillStyle([0xe08a5a, 0xd8b06a, 0xb8604e][i % 3]!, 0.6).fillEllipse(x, y, 4 + 7 * Math.abs(Math.cos(turn)), 4)
      else g.fillStyle(0xf1eee2, 0.32).fillCircle(x, y, 1.6)
    })
}
