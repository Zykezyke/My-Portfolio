import type { GameObjects, Scene } from 'phaser'
import { GARDEN_EVERY } from '../rules/pool'
import { gardenReach, WREATH } from '../sim/abilities'
import { RUSH } from '../rules/pool'
import { footing, floorAt, varied } from '../sim/combat'
import { spread, type Patch } from '../sim/ground'
import type { World, Zone } from '../sim/types'
import type { Effects } from './effects'

/* Magatsumi's garden. It grows where the player goes and withers where they have been, runs over the edges
   of ledges, and gets deeper, darker and taller with every stage. */

/** Units between two plants. Each has a place of its own on the ground, so they come up rather than slide along. */
const APART = 30
const stray = (i: number, n: number) => ((((i * n + 57) % 101) + 101) % 101) / 101

/** What grows at each stage, from the smallest to the tallest. */
const kinds = [
  ['sprout', 'fern', 'bud', 'sprout', 'iris'],
  ['fern', 'bud', 'iris', 'briar', 'sprout', 'iris'],
  ['briar', 'iris', 'fern', 'briar', 'bud', 'spiderlily'],
  ['briar', 'spiderlily', 'iris', 'spiderlily', 'fern', 'briar'],
] as const
/** How tall it all gets. */
const tall = [0.56, 0.62, 0.68, 0.74] as const

interface Plant {
  image: GameObjects.Image
  x: number
  y: number
  /** 0 is still in the ground. */
  grown: number
}

export const createGarden = (scene: Scene, fx: Effects, scaleOf: (key: string) => number) => {
  const plants = new Map<string, Plant>()
  const spare: GameObjects.Image[] = []
  const voids: GameObjects.Image[] = []
  let reach = 0
  let dark = 0
  let shown = 0
  return {
    update: (world: World, { clock, dt, still, density, view, lines }: { clock: number; dt: number; still: boolean; density: number; view: { x: number; width: number }; lines: GameObjects.Graphics }) => {
      const { run, player: p } = world
      const open = run.open && p.state !== 'dead'
      const stage = run.evo
      const near = (from: number, to: number, pace: number) => (still ? to : from + (to - from) * (1 - Math.exp(-dt * pace)))
      reach = near(reach, open ? Math.min(gardenReach(world), 900) : 0, open ? 5 : 7)
      // Where there is nobody to fight it keeps low, and leaves the place as quiet as it is
      const calm = world.plan.kind === 'meadow'
      dark = near(dark, open && stage > 0 && !calm ? 1 : 0, 5)
      shown = near(shown, stage, 3)
      const patches: Patch[] = reach > 12 ? spread(world, p.x, footing(world), reach) : []

      const wanted = new Set<string>()
      const [left, right] = [view.x - 60, view.x + view.width + 60]
      for (const { y, from, to } of patches)
        for (let i = Math.ceil(Math.max(from, left) / APART); i * APART <= Math.min(to, right); i++) if (!calm || i % 4 === 0) wanted.add(`${i} ${y}`)
      for (const key of wanted) {
        if (plants.has(key)) continue
        const [i, y] = key.split(' ').map(Number) as [number, number]
        const names = kinds[calm ? 0 : stage]
        const name = names[((i * 7) % names.length + names.length) % names.length]!
        const image = (spare.pop() ?? scene.add.image(0, 0, name)).setTexture(name).setVisible(true).setOrigin(0.5, 0.97).setFlipX(stray(i, 23) > 0.5)
        plants.set(key, { image, x: i * APART + (stray(i, 37) - 0.5) * 12, y, grown: 0 })
      }
      // Everything snaps together, a moment before it cuts
      const every = Math.round(GARDEN_EVERY * (run.skills[2] >= 6 ? 0.67 : 1))
      const snap = open && !still ? Math.max(0, 1 - ((world.tick + 1) % every) / 8) : 0
      const wilts = varied(world, 'magatsumi', 2)
      for (const [key, plant] of plants) {
        const { image, x, y } = plant
        const i = Math.round(x / APART)
        const want = wanted.has(key) ? 1 : 0
        const before = plant.grown
        plant.grown = still ? want : Math.max(0, Math.min(1, plant.grown + (want ? dt * (3 + stray(i, 61) * 3) : -dt * 2.4)))
        if (plant.grown === 0 && !want) {
          spare.push(image.setVisible(false))
          plants.delete(key)
          continue
        }
        if (before === 0 && Math.random() < 0.3 * density) fx.add({ key: 'dust', x, y: -y - 4, life: 0.35, from: 0.05, to: 0.15, vy: -20, fade: 0.1, alpha: 0.6, depth: 9 })
        const k = plant.grown
        // A little too far, then back
        const up = 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2
        // Only low ones grow in front of the fighters, so that nobody is hidden
        const front = i % 4 === 0
        const size = (0.52 + stray(i, 41) * 0.5) * (front ? 0.5 : tall[stage]) * scaleOf(image.texture.key)
        const wind = still ? 0 : Math.sin(clock * 2.1 + x * 0.013) * 0.07 + Math.sin(clock * 5 + i) * 0.02
        // They lean towards the edge as it passes, and bow to whoever walks through
        const bow = Math.max(-1, Math.min(1, (x - p.x) / 60)) * Math.max(0, 1 - Math.abs(x - p.x) / 60) * 0.35
        image
          .setPosition(x, 3 - y)
          .setScale(size * (0.6 + 0.4 * up), Math.max(0.01, size * up * (1 + snap * 0.24)))
          .setRotation(wind + bow + (stray(i, 13) - 0.5) * 0.24)
          .setAlpha(Math.min(front ? 0.75 : 0.62, k * 2.5))
          .setDepth(front ? 12.2 : 6 + (i % 5) * 0.1)
        if (wilts) image.setTint(0xd58a9a)
        else image.clearTint()
      }

      let used = 0
      if (dark > 0.02)
        for (const { y, from, to } of patches) {
          const image = (voids[used++] ??= scene.add.image(0, 0, 'kodoku').setDepth(3.8))
          const half = (to - from) / 2
          image.setVisible(true).setAlpha(dark * 0.42).setPosition((from + to) / 2, 5 - y).setScale(((half / 300) * (1 + (still ? 0 : 0.015 * Math.sin(clock * 3)))) / 2, ((y > 0 ? 0.42 : Math.min(1.35, 0.55 + half / 480)) * (1 + shown * 0.1)) / 2)
        }
      for (const image of voids.slice(used)) image.setVisible(false)

      // Down the side of a ledge it hangs as vines
      for (const { y, from, to } of patches) {
        if (y === 0) continue
        for (const [end, way] of [[from, -1], [to, 1]] as const) {
          if (Math.abs(end - p.x) >= reach - 6) continue
          const below = floorAt(world, end + way, y - 1)
          const long = Math.min(y - below, Math.max(0, (reach - Math.abs(end - p.x)) / 0.15))
          for (const j of [0, 1, 2]) {
            const at = (k: number) => ({ x: end + way * (2 + j * 5 + Math.sin(k * 7 + j * 2 + (still ? 0 : clock * 1.6)) * (3 + k * 4)), y: -y + k * long * (1 - j * 0.12) })
            for (const [wide, color] of [[4.4, 0xa9a2b8], [2.8, 0x15101d]] as const) {
              lines.lineStyle(wide, color, j ? 0.45 : 0.65)
              for (let n = 0; n < 9; n++) lines.lineBetween(at(n / 9).x, at(n / 9).y, at((n + 1) / 9).x, at((n + 1) / 9).y)
            }
            const leaf = at(0.35 + j * 0.2)
            lines.fillStyle(stage ? 0xb096e6 : 0x9bbf86, 0.7).fillEllipse(leaf.x + way * 5, leaf.y, 10, 5)
          }
        }
      }

      if (density === 0 || still || patches.length === 0 || !open) return
      const somewhere = () => {
        const patch = patches[Math.floor(Math.random() * patches.length)]!
        return { x: patch.from + Math.random() * (patch.to - patch.from), y: 2 - patch.y }
      }
      if (Math.random() < (0.1 + stage * 0.05) * density) fx.add({ key: stage ? 'mote' : 'petal', ...somewhere(), life: 1.1, from: 0.55, to: 0.12, vy: -60 - Math.random() * 50, vx: (Math.random() - 0.5) * 40, rotate: Math.random() * 6, spin: 2, fade: 0.3, tint: stage ? undefined : 0xd8c8f4, depth: 12.1 })
      // The last two stages reach up out of the dark
      if (stage >= 2 && !calm && Math.random() < (stage === 3 ? 0.09 : 0.06)) {
        const { x, y } = somewhere()
        fx.add({ key: 'tendril', x, y: y + 4, life: 0.8, from: 0.5 + Math.random() * 0.3, to: 0.75 + stage * 0.12, tall: 1.2, originY: 0.98, rotate: (Math.random() - 0.5) * 0.5, flip: Math.random() < 0.5, alpha: 0.6, fade: 0.55, depth: 5.8 })
      }
    },
    clear: () => {
      for (const { image } of plants.values()) image.destroy()
      for (const image of [...spare.splice(0), ...voids.splice(0)]) image.destroy()
      plants.clear()
      ;[reach, dark, shown] = [0, 0, 0]
    },
  }
}

/** How wide the centipede's ring is without an awakening, which its length is drawn for. */
const WIDE = RUSH[0].wide
/** The ring the centipede runs in as it closes: `k` from 0 to 1, and which of its segments, and how wide it starts. */
export const ringOf = (k: number, i: number, wide: number = WIDE) => {
  // Behind the head comes a tail that is still further out, so the ring is a spiral until it has closed
  const own = Math.max(0, k - i * 0.0085)
  const far = 1 - own ** 1.7
  const a = -1.9 + own * 15.5
  const r = 34 + (wide - 34) * far
  return { x: Math.cos(a) * r, y: -52 + Math.sin(a) * r * (0.3 + 0.12 * own), rotate: Math.atan2(Math.cos(a) * 0.36, -Math.sin(a)), near: Math.sin(a) > 0, size: 1.55 - 0.45 * own }
}
export const SEGMENTS = 46

/** The centipede wraps around the player, longer the wider its ring is: it closes in, and everything inside is dragged along. */
export const drawWreath = (fx: Effects, zone: Zone, at: { x: number; y: number }, between: number, density: number) => {
  const t = Math.max(0, zone.t - 1 + between)
  const k = Math.min(1, t / WREATH.closes)
  const segments = Math.min(SEGMENTS, Math.round((SEGMENTS * zone.w) / WIDE))
  const grown = Math.min(1.2, 0.5 + (0.5 * zone.w) / WIDE)
  for (let i = segments - 1; i >= 0; i--) {
    const { x, y, rotate, near, size } = ringOf(k, i, zone.w)
    fx.add({ key: i ? 'segment' : 'segmentHead', x: at.x + x, y: at.y + y, life: 0, from: grown * size * (1 - i * 0.006), alpha: Math.min(1, t / 6), fade: 1, rotate, depth: near ? 12.6 : 8.2 })
  }
  if (Math.random() < 0.7 * density) {
    const a = Math.random() * Math.PI * 2
    const far = zone.w * (1 - k ** 1.7) + 60
    fx.add({ key: 'streak', x: at.x + Math.cos(a) * far, y: at.y - 50 + Math.sin(a) * far * 0.4, life: 0.22, from: 0.9, to: 0.3, vx: -Math.cos(a) * 420, vy: -Math.sin(a) * 170, rotate: a, tint: 0xb096e6, fade: 0.3, depth: 9 })
  }
}
