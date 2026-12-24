import type { GameObjects, Textures } from 'phaser'
import type { Motion } from '../../../powers/motion'
import { alive, breathing, clamp, realm, tall, varied } from '../sim/combat'
import type { Foe, GameEvent, Player, Run, Shot, World, Zone } from '../sim/types'
import { BED, GATHER } from '../sim/abilities'
import { createWorld, step, TICK } from '../sim/world'
import { STAGE } from '../rules/levels'
import { drawArt, drawBackdrop, drawDigits, drawSheet, drawSun, FRAME, LAYER, toNumber, type Sheet } from './art'
import { createEffects, type Effects } from './effects'
import { foeLooks, palettes, playerLook } from './looks'
import { drawFigure, type Pose } from './figure'
import { aim, createMover } from './moves'
import { foeStrips } from './poses'
import { Scale, Scene } from './phaser'
import type { SoundKit } from './sound'
import { lands, lingeringIn, techniqueFile } from '../sounds'
import { moments } from '../../../sound/moments'

/** What the page shows around the fight. */
export interface Hud {
  hp: number
  maxHp: number
  gauge: number
  /** Share of each cooldown left, 0 when ready. */
  cooldowns: [number, number]
  score: number
  level: number
  combo: number
  boss: { name: string; share: number } | null
  phase: World['phase']
  /** A True Realm that was just called on. */
  realm: string | null
}

export interface SceneOptions {
  run: Run
  motion: Motion
  sound: SoundKit
  held: () => number
  onHud: (hud: Hud) => void
  /** The buttons for the tick about to be played, until the run ends. */
  onTick: (held: number) => void
  onWon: () => void
  onOver: () => void
  onStruggle: () => void
  onFail: () => void
}

/** World units the view is tall, when the screen's shape allows it. */
const VIEW_TALL = 540
/** Where the ground sits in the view, from the top. */
const GROUND_AT = 0.81

/** Tint for the black lily: dark, but still readable against the background. */
const BLACK = 0x6f5587

type Spot = { x: number; y: number }

/** Lilies in Yuri's bed, and where each grows. */
const BLOOMS = 30
const bedSpot = (i: number) => {
  const stray = (n: number) => ((i * n) % 31) / 31
  return { off: ((i + 0.5) / BLOOMS - 0.5) * 2 * BED.to + (stray(17) - 0.5) * 12, high: 14 + stray(11) * 30, size: 0.3 + stray(7) * 0.2 }
}

export class TrialScene extends Scene {
  private options: SceneOptions
  private world!: World
  private fx!: Effects
  private player!: GameObjects.Image
  /** The player is drawn afresh for every frame. The others are earlier moments of it, for a trail. */
  private figure!: Textures.CanvasTexture
  private echoes: Textures.CanvasTexture[] = []
  private echo = 0
  private echoAt = 0
  private mover = createMover()
  /** How far the player is squashed (below 0) or stretched, and which way they have turned. */
  private spring = 0
  private turned = 1
  private aloft = false
  private ahead = 0
  private punch = 0
  private zoom = 1
  /** Seconds the phoenix has been out, up to one. */
  private risen = 0
  private shades: GameObjects.Image[] = []
  private foeImages = new Map<number, GameObjects.Image>()
  private shotImages = new Map<number, GameObjects.Image>()
  private zoneImages = new Map<number, GameObjects.Image[]>()
  private ledges: GameObjects.Image[] = []
  private icons: GameObjects.Image[] = []
  private lines!: GameObjects.Graphics
  private ground!: GameObjects.Graphics
  private sun!: GameObjects.Image
  private far!: GameObjects.TileSprite
  private near!: GameObjects.TileSprite
  private sheets = new Map<string, Sheet>()
  private details = new Map<string, number>()
  private before = new Map<number, Spot>()
  private behind = 0
  private cameraX = 0
  private shake = 0
  private hudAt = 0
  private told: World['phase'] | null = null
  private slow = 0
  private clock = 0
  private called = { name: '', until: 0 }
  /** Until when a technique's own file stands for the sounds it sets off. */
  private voiced = 0
  /** The technique being drawn back, and its file if that has begun to play. */
  private drawing: { t: number; file: string | null } | null = null
  /** Whether the crows' last blow is already on its way. */
  private closing = false
  /** The tick of the bed's last cut that has been drawn. */
  private cutAt = -1
  private backdrop = -1
  private flash!: GameObjects.Rectangle

  constructor(options: SceneOptions) {
    super('trial')
    this.options = options
  }

  setMotion(motion: Motion) {
    this.options.motion = motion
  }

  /** Share of the decorative particles to show. */
  private get density() {
    return { full: 1, reduced: 0.4, none: 0 }[this.options.motion]
  }

  create() {
    try {
      this.build()
    } catch (error) {
      console.error(error)
      this.options.onFail()
    }
  }

  private build() {
    const { blade } = this.options.run
    const add = (key: string, canvas: HTMLCanvasElement, detail: number) => {
      this.textures.addCanvas(key, canvas)
      this.details.set(key, 1 / detail)
    }
    for (const [key, canvas] of Object.entries(drawArt(blade))) add(key, canvas, detailOf(key))
    drawDigits().forEach((canvas, i) => add(`digit${i}`, canvas, 2))
    add('sun', drawSun(blade), 1.5)

    this.figure = this.textures.createCanvas('who-player', FRAME.w * 2, FRAME.h * 2)!
    this.echoes = [0, 1, 2, 3, 4].map((i) => this.textures.createCanvas(`echo${i}`, FRAME.w, FRAME.h)!)
    this.sun = this.add.image(0, 0, 'sun').setDepth(0).setScale(1 / 1.5)
    this.far = this.add.tileSprite(0, 0, 100, LAYER.h, 'sun').setDepth(1).setOrigin(0.5, 1)
    this.near = this.add.tileSprite(0, 0, 100, LAYER.h, 'sun').setDepth(2).setOrigin(0.5, 1)
    this.ground = this.add.graphics().setDepth(3)
    this.lines = this.add.graphics().setDepth(12)
    this.player = this.add.image(0, 0, 'who-player').setOrigin(FRAME.footX / FRAME.w, FRAME.footY / FRAME.h).setDepth(11).setScale(0.5)
    this.flash = this.add.rectangle(0, 0, 10, 10, 0xebe7df).setDepth(20).setAlpha(0)
    this.fx = createEffects(this, (key) => this.details.get(key) ?? 1)
    this.scale.on(Scale.Events.RESIZE, this.resize, this)
    this.play(this.options.run)
  }

  /** Starts the run's current level. */
  play(run: Run) {
    this.options.run = run
    this.world = createWorld(run)
    const { plan } = this.world
    for (const map of [this.foeImages, this.shotImages]) {
      for (const image of map.values()) image.destroy()
      map.clear()
    }
    for (const images of this.zoneImages.values()) for (const image of images) image.destroy()
    this.zoneImages.clear()
    this.before.clear()
    this.fx.clear()
    this.options.sound.linger({})
    this.drawing = null
    this.closing = false
    this.behind = 0
    this.told = null
    for (const image of this.ledges) image.destroy()
    this.ledges = plan.stretches.flatMap((stretch, i) =>
      stretch.ledges.map((ledge) => this.add.image(i * STAGE + ledge.x, -ledge.y - 4, 'ledge').setOrigin(0.5, 0.2).setDepth(5).setScale(ledge.w / 540, 0.5)),
    )
    // Drawn before the fight starts, so nobody's arrival causes a hitch
    const cast = plan.boss ? [plan.boss, 'blade' as const, 'bow' as const] : plan.stretches.flatMap(({ waves }) => waves.flatMap((wave) => wave.map(({ id }) => id)))
    for (const id of new Set(cast)) {
      if (this.sheets.has(id)) continue
      const { look, manner } = foeLooks[id]
      this.addSheet(id, drawSheet(look, foeStrips(manner), 1.6))
    }
    if (this.backdrop !== plan.scene) this.setBackdrop(plan.scene)
    this.cameraX = this.world.player.x
    this.resize()
    this.report()
  }

  private addSheet(key: string, sheet: Sheet) {
    const texture = this.textures.addCanvas(`who-${key}`, sheet.canvas)!
    sheet.frames.forEach(({ x, y, w, h }, i) => texture.add(i, 0, x, y, w, h))
    this.sheets.set(key, sheet)
  }

  private setBackdrop(scene: number) {
    this.backdrop = scene
    const { sky, ground, line, far, near } = drawBackdrop(this.options.run.blade, scene)
    this.cameras.main.setBackgroundColor(sky)
    for (const [key, canvas] of [['far', far], ['near', near]] as const) {
      if (this.textures.exists(`${key}${scene}`)) continue
      this.textures.addCanvas(`${key}${scene}`, canvas)
    }
    this.far.setTexture(`far${scene}`)
    this.near.setTexture(`near${scene}`)
    const g = this.ground.clear()
    const [from, to] = [-1200, STAGE * 5]
    g.fillStyle(toNumber(ground)).fillRect(from, 0, to - from, 700)
    g.lineStyle(3, toNumber(line)).lineBetween(from, 0, to, 0)
    // Short strokes of ink on the floor
    g.lineStyle(1.5, toNumber(line), 0.4)
    for (let x = from; x < to; x += 97) {
      const y = 14 + ((x * 37) % 61 + 61) % 61
      g.lineBetween(x, y, x + 34 + (((x * 13) % 40) + 40) % 40, y)
    }
  }

  private resize() {
    const camera = this.cameras.main
    const { width, height } = this.scale
    camera.setSize(width, height)
    this.zoom = Math.max(height / VIEW_TALL, width / STAGE)
    camera.setZoom(this.zoom)
  }

  override update(_: number, delta: number) {
    const { options, world: w } = this
    const dt = Math.min(delta / 1000, 0.1)
    this.clock += dt
    this.behind += dt
    let steps = 0
    while (this.behind >= TICK) {
      this.behind -= TICK
      // After a long stall, carry on from here rather than race to catch up
      if (++steps > 5) {
        this.behind = 0
        break
      }
      this.before.clear()
      this.before.set(0, { x: w.player.x, y: w.player.y })
      for (const foe of w.foes) this.before.set(foe.key, { x: foe.x, y: foe.y })
      for (const shot of w.shots) this.before.set(shot.key, { x: shot.x, y: shot.y })
      const held = options.held()
      if (w.phase !== 'over') options.onTick(held)
      step(w, held)
      this.announce()
      for (const event of w.events) this.show(event)
      if (w.phase === 'won' || w.phase === 'over') break
    }
    this.watchSpeed(delta)
    this.risen = w.player.flames > 0 ? Math.min(1, this.risen + dt * 2.5) : 0
    this.lines.clear()
    this.drawPlayer(dt)
    this.drawFoes()
    this.drawShots()
    this.drawZones()
    this.follow(dt)
    this.fx.update(dt)
    options.sound.linger(lingeringIn(w))

    if (w.phase !== this.told) {
      const { phase } = w
      this.told = phase
      this.report()
      if (phase === 'clear') options.sound.play('clear')
      if (phase === 'won') options.onWon()
      if (phase === 'over') {
        options.sound.playFile('defeat')
        options.onOver()
      }
    } else if ((this.hudAt += dt) > 0.08) this.report()
  }

  /** Asks for less when frames keep coming late. */
  private watchSpeed(delta: number) {
    this.slow = delta > 26 ? this.slow + delta : Math.max(0, this.slow - delta * 2)
    if (this.slow < 3000) return
    this.slow = -6000
    this.options.onStruggle()
  }

  private report() {
    this.hudAt = 0
    const { run, stats, player, kit, foes, phase, combo } = this.world
    const boss = foes.find((foe) => foe.boss)
    const left = (i: 0 | 1) => (i && player.stored > 0 && player.guard === 0 ? 0 : Math.min(1, player.cooldowns[i] / Math.max(1, kit.abilities[i].cooldown * stats.cooldown)))
    this.options.onHud({
      hp: Math.ceil(run.hp),
      maxHp: stats.maxHp,
      gauge: Math.floor(player.gauge),
      cooldowns: [left(0), left(1)],
      score: run.score,
      level: run.level,
      combo,
      boss: boss ? { name: (boss.type as unknown as { name: string }).name, share: Math.max(0, boss.hp / boss.maxHp) } : null,
      phase,
      realm: this.clock < this.called.until ? this.called.name : null,
    })
  }

  private get between() {
    return this.options.motion === 'none' ? 1 : this.behind / TICK
  }
  /** Where something is drawn: between its last two steps, so motion is even at any frame rate. */
  private spot(key: number, x: number, y: number): Spot {
    const last = this.before.get(key)
    // Not between the two ends of a teleport
    if (!last || Math.abs(last.x - x) > 60) return { x, y: -y }
    const k = this.between
    return { x: last.x + (x - last.x) * k, y: -(last.y + (y - last.y) * k) }
  }

  private frame(key: string, strip: string, i: number) {
    const { at, count } = this.sheets.get(key)!.strips[strip]!
    return at + clamp(Math.floor(i), 0, count - 1)
  }

  /** Draws the player as they stand right now. */
  private pose(p: Player, x: number, dt: number) {
    const still = this.options.motion === 'none'
    const windup = p.state === 'cast' ? this.world.kit.abilities[p.step as 0 | 1 | 2].windup : 0
    const target = aim(p, p.t + (still ? 0 : this.between), still ? 0 : this.clock, windup, p.face, x)
    const pose: Pose = this.mover(p, target, dt, !still)
    const { context } = this.figure
    context.clearRect(0, 0, FRAME.w * 2, FRAME.h * 2)
    context.save()
    context.scale(2, 2)
    context.translate(FRAME.footX, FRAME.footY)
    drawFigure(context, playerLook(this.world.run.blade), pose)
    context.restore()
    this.figure.refresh()
  }

  /** Leaves a fading outline of the player in the blade's color where they are now. */
  private trail(x: number, y: number, face: number, alpha: number) {
    this.echo = (this.echo + 1) % this.echoes.length
    const echo = this.echoes[this.echo]!
    const { context } = echo
    context.save()
    context.globalCompositeOperation = 'copy'
    context.drawImage(this.figure.canvas, 0, 0, FRAME.w, FRAME.h)
    context.globalCompositeOperation = 'source-in'
    context.fillStyle = palettes[this.world.run.blade].accent
    context.fillRect(0, 0, FRAME.w, FRAME.h)
    context.restore()
    echo.refresh()
    this.fx.add({ key: `echo${this.echo}`, x, y, life: 0.26, alpha, fade: 0, flip: face < 0, originX: face < 0 ? 1 - FRAME.footX / FRAME.w : FRAME.footX / FRAME.w, originY: FRAME.footY / FRAME.h, depth: 10 })
  }

  private drawPlayer(dt: number) {
    const { player: p } = this.world
    const { motion } = this.options
    const { x, y } = this.spot(0, p.x, p.y)
    const blink = p.safe > 0 && p.state !== 'dash' && p.state !== 'cast' && Math.floor(this.clock * 14) % 2 === 0
    this.pose(p, x, dt)

    // Gives a little when landing, stretches on the way up, and turns round rather than flipping
    const aloft = p.y > 0 && Math.abs(p.vy) > 0.01
    if (this.aloft && !aloft && p.state !== 'dead') {
      this.spring = -0.17
      if (this.density > 0) for (const way of [-1, 1]) this.fx.add({ key: 'dust', x: x + way * 14, y: y - 5, life: 0.3, from: 0.06, to: 0.2, tall: 0.6, alpha: 0.45, vx: way * 70, fade: 0, depth: 9 })
    }
    this.aloft = aloft
    this.spring *= Math.exp(-dt * 13)
    this.turned += (p.face - this.turned) * (1 - Math.exp(-dt * 34))
    if (motion === 'none') [this.spring, this.turned] = [0, p.face]
    const wide = Math.abs(this.turned) < 0.25 ? 0.25 * p.face : this.turned
    this.player.setPosition(x, y).setScale(0.5 * wide * (1 - this.spring * 0.8), 0.5 * (1 + this.spring)).setAlpha(p.mask > 0 ? 0.4 : blink && motion !== 'none' ? 0.55 : 1)
    const fast = p.state === 'dash' || p.state === 'plunge' || (p.state === 'slash' && p.step === 2 && p.t < 14)
    if (fast && motion !== 'none' && this.clock > this.echoAt) {
      this.echoAt = this.clock + 0.04
      this.trail(x, y, p.face, motion === 'full' ? 0.5 : 0.28)
    }
    this.shade(0, x, 1)

    this.drawRealms(p, x, y)
    if (p.state === 'block' && p.step === 1 && p.t < 12) this.fx.add({ key: 'mark', x: x + p.face * 28, y: y - 62, life: 0, from: 0.7, fade: 1, rotate: this.clock * 6 })
    if (p.guard > 0 && !p.coil) this.fx.add({ key: 'fishRed', x: x + p.face * 26, y: y - 50, life: 0, from: 0.62, fade: 1, rotate: (p.face > 0 ? -0.5 : 3.6) + Math.sin(this.clock * 9) * 0.2, depth: 12 })
    if (p.cloak > 0) {
      const a = this.clock * 4.4
      this.fx.add({ key: Math.floor(this.clock * 8) % 2 ? 'fishMixed' : 'fishMixed2', x: x + Math.cos(a) * 58, y: y - 48 + Math.sin(a) * 20, life: 0, from: 0.46, fade: 1, rotate: a + Math.PI / 2, depth: Math.sin(a) > 0 ? 12 : 10 })
    }
    if (p.pollen > 0)
      for (let i = 0; i < 4; i++) {
        const a = this.clock * 2.2 + (i / 4) * Math.PI * 2
        this.fx.add({ key: 'puff', x: x + Math.cos(a) * 34, y: y - 46 + Math.sin(a * 1.4) * 34, life: 0, from: 0.16, fade: 1, depth: Math.sin(a) > 0 ? 12 : 10 })
      }
    if (p.flames > 0) this.drawPhoenix(p, x, y)
    if (p.state === 'dash' && this.density > 0 && p.t % 3 === 1) this.fx.add({ key: 'dust', x: x - p.face * 20, y: y - 20, life: 0.35, from: 0.12, to: 0.4, alpha: 0.4, fade: 0, depth: 9 })
  }

  /** Suzaku: a phoenix of flame behind the player, its wings as wide as its fire reaches. */
  private drawPhoenix(p: Player, x: number, y: number) {
    const still = this.options.motion === 'none'
    const beat = still ? 0 : Math.sin(this.clock * 5.2)
    const black = varied(this.world, 'tobimune', 2)
    const size = (black ? 1.45 : realm(this.world, 'tobimune', 2) ? 1.3 : 0.86) * Math.min(1, 0.3 + this.risen)
    // Fades out as it ends, so nobody is caught out
    const alpha = (black ? 0.95 : 0.72) * Math.min(1, p.flames / 40)
    const up = y - 74 * size - 4 + beat * 4
    // A second, larger and fainter one behind it is the glow
    for (const [grow, faint, depth] of [[1.14, 0.3, 9.2], [1, 1, 9.4]] as const) {
      const s = size * grow
      for (const way of [-1, 1])
        this.fx.add({ key: black ? 'wingBlack' : 'wing', x: x + way * 3 * s, y: up + 6, life: 0, from: s, tall: 1 + beat * 0.14, alpha: alpha * faint, fade: 1, rotate: way * (0.04 + beat * -0.16), flip: way < 0, originX: way < 0 ? 1 - 14 / 190 : 14 / 190, originY: 160 / 220, depth })
      this.fx.add({ key: black ? 'phoenixBlack' : 'phoenix', x, y: up, life: 0, from: s, alpha: alpha * faint, fade: 1, rotate: (beat * 0.03 - 0.02) * p.face, flip: p.face < 0, depth: depth + 0.1 })
    }
    if (Math.random() < 0.35 * this.density) {
      const side = (Math.random() - 0.5) * 2
      this.fx.add({ key: black ? 'flameBlack' : 'flame', x: x + side * 130 * size, y: up - Math.abs(side) * 40 * size + 10, life: 0.6, from: 0.3, to: 0.08, vy: -70, vx: side * 20, depth: 9.6 })
    }
  }

  /** What moves around the player while a True Realm lasts. */
  private drawRealms(p: Player, x: number, y: number) {
    const { blade } = this.world.run
    const around = (keys: readonly string[], count: number, far: number, size: number, turns: number, facing = false, tint?: number) => {
      for (let i = 0; i < count; i++) {
        const a = this.clock * turns + (i / count) * Math.PI * 2
        this.fx.add({ key: keys[i % keys.length]!, x: x + Math.cos(a) * far, y: y - 46 + Math.sin(a) * far * 0.34, life: 0, from: size, fade: 1, rotate: facing ? Math.atan2(Math.cos(a) * 0.34, -Math.sin(a)) : a, depth: Math.sin(a) > 0 ? 12 : 10, tint })
      }
    }
    if (p.imbue > 0) {
      // Blinks when it is about to run out
      if (p.imbue < 70 && Math.floor(this.clock * 10) % 2) return
      if (blade === 'enten') around([Math.floor(this.clock * 8) % 2 ? 'fishBlack' : 'fishBlack2'], 1, 66, 0.55, 3.6, true)
      if (blade === 'koyoi') {
        around(['petal'], 5, 60, 0.9, 2.4, false, varied(this.world, 'koyoi', 0) ? BLACK : undefined)
        this.fx.add({ key: 'lily', x, y: y + 2, life: 0, from: 0.62, tall: 0.3, fade: 1, depth: 5.5, tint: varied(this.world, 'koyoi', 0) ? BLACK : undefined })
      }
      if (blade === 'kumeyuri') around(['cup', 'fan'], 4, 64, 0.5, 2)
      if (blade === 'kuregumo') {
        this.fx.add({ key: 'ring', x, y, life: 0, from: 0.42, tall: 0.26, fade: 1, spin: 20, rotate: this.clock * 5, depth: 5.5 })
        const black = varied(this.world, 'kuregumo', 0)
        if (Math.random() < (black ? 0.3 : 0.16) + 0.24 * this.density) {
          const a = Math.random() * Math.PI * 2
          this.fx.add({ key: this.bolt(), x: x + Math.cos(a) * 26, y: y - 48 + Math.sin(a) * 34, life: black ? 0.16 : 0.1, from: black ? 0.27 : 0.16, tall: 1.2, rotate: a, fade: 0.6 })
        }
      }
    }
    // Blinks when it is about to run out
    const shown = (ticks: number) => ticks > 0 && (ticks > 70 || Math.floor(this.clock * 10) % 2 === 0)
    if (shown(p.rime)) {
      around(['spike'], 6, 74, 0.42, 1.2)
      this.fx.add({ key: 'ring', x, y, life: 0, from: 1.15, tall: 0.2, alpha: 0.7, fade: 1, rotate: 0, depth: 5.5 })
    }
    if (p.crows > 0) this.drawFeathers(p)
    if (p.rain > 0) this.drawRain(p)
    if (shown(p.mask)) around(['fan'], 3, 52, 0.55, 3)
    if (shown(p.share)) around(['cup'], 5, 74, 0.62, 1.6)
    if (shown(p.venom)) around(['cup'], 2, 60, 0.6, 2, false, 0xb58cff)
    if (p.stored > 0) around(['fishRed'], p.stored, 62, 0.3, 2.4, true)
    if (shown(p.boost)) {
      // Grows with the strength it gives
      const size = 0.55 + p.might * 0.05
      for (const way of [-1, 1]) this.fx.add({ key: 'ring', x, y: y - 46, life: 0, from: size + 0.04 * Math.sin(this.clock * 12), alpha: 0.75, fade: 1, rotate: way * this.clock * 5, depth: way < 0 ? 9.5 : 12, tint: way < 0 ? 0xff6a50 : 0xffd27a })
      if (Math.random() < (0.25 + p.might * 0.06) * this.density) this.fx.add({ key: 'mark', x: x + (Math.random() - 0.5) * 70, y: y - Math.random() * 80, life: 0.45, from: 0.45, to: 0.1, vy: -110, tint: Math.random() < 0.5 ? 0xff6a50 : 0xffd27a })
    }
    if (shown(p.pollen) && breathing(this.world)) this.fx.add({ key: 'ring', x, y: y - 46, life: 0, from: 0.5 + 0.03 * Math.sin(this.clock * 6), alpha: 0.7, fade: 1, rotate: this.clock * 2, depth: 9.5 })
    if (p.guard > 0 && varied(this.world, 'enten', 1)) this.fx.add({ key: 'ring', x, y: y - 46, life: 0, from: 0.7 + 0.08 * Math.sin(this.clock * 14), fade: 1, rotate: this.clock * 4, depth: 12, tint: 0xff8f80 })
    if (p.cloak > 0 && varied(this.world, 'enten', 2)) {
      this.fx.add({ key: 'ring', x, y: y - 46, life: 0, from: 0.5 + 0.05 * Math.sin(this.clock * 18), alpha: 0.8, fade: 1, rotate: -this.clock * 6, depth: 9.5, tint: 0xff5a4a })
      if (Math.random() < 0.5 * this.density) this.fx.add({ key: 'mark', x: x + (Math.random() - 0.5) * 60, y: y - 20 - Math.random() * 60, life: 0.4, from: 0.4, to: 0.1, vy: -90, tint: Math.random() < 0.5 ? 0xff6a50 : 0xffd27a })
    }
    if (p.night > 0) {
      const view = this.cameras.main.worldView
      this.lines.fillStyle(0x08060c, 0.42 * Math.min(1, p.night / 20)).fillRect(view.x - 20, view.y - 20, view.width + 40, view.height + 40)
    }
    if (p.coil > 0)
      for (let i = 0; i < 9; i++) {
        const a = this.clock * 3 - i * 0.42
        this.fx.add({ key: i ? 'segment' : 'segmentHead', x: x + Math.cos(a) * 62, y: y - 46 + Math.sin(a) * 26, life: 0, from: 0.95, fade: 1, rotate: Math.atan2(Math.cos(a) * 26, -Math.sin(a) * 62), depth: Math.sin(a) > 0 ? 12.5 : 10 })
      }
    if (p.hush > 0) this.fx.add({ key: 'eye', x: this.cameraX, y: this.cameras.main.worldView.y + this.cameras.main.worldView.height * 0.2, life: 0, from: 1.5 + 0.05 * Math.sin(this.clock * 2), alpha: Math.min(0.85, p.hush / 60), fade: 1, depth: 3.5 })
  }

  /** Hunting Crows: feathers fly in from every side until there is nothing else to see. */
  private drawFeathers(p: Player) {
    const view = this.cameras.main.worldView
    const k = clamp(1 - (p.crows - this.between) / GATHER, 0, 1)
    this.lines.fillStyle(0x08080b, 0.8 * k * k).fillRect(view.x - 20, view.y - 20, view.width + 40, view.height + 40)
    const [columns, rows] = [12, 8]
    for (let i = 0; i < columns * rows; i++) {
      const stray = (n: number) => ((i * n) % 97) / 97
      const start = stray(61) * 0.55
      const near = clamp((k - start) / 0.4, 0, 1)
      if (near === 0) continue
      const [column, row] = [i % columns, Math.floor(i / columns)]
      const x = view.x + ((column + stray(37)) / columns) * view.width
      const y = view.y + ((row + stray(53)) / rows) * view.height
      // Each comes from beyond the nearer side
      const far = (1 - near) ** 2
      this.fx.add({ key: 'plume', x: x + (column < columns / 2 ? -1 : 1) * far * view.width * 0.6, y: y - far * 160, life: 0, from: 1.15 + stray(29) * 0.5, alpha: Math.min(1, near * 2), fade: 1, rotate: stray(71) * 6.3 + far * 5, depth: 14 })
    }
  }

  /** Kou's rain: slanting strokes over the whole view, under a darker sky. */
  private drawRain(p: Player) {
    const view = this.cameras.main.worldView
    const alpha = Math.min(1, p.rain / 40, (600 - p.rain) / 20 + 0.1)
    this.lines.fillStyle(0x0b1a2a, 0.3 * alpha).fillRect(view.x - 20, view.y - 20, view.width + 40, view.height + 40)
    const count = this.options.motion === 'full' ? 110 : 60
    const time = this.options.motion === 'none' ? 0 : this.clock
    const floor = view.y + view.height * GROUND_AT
    for (let i = 0; i < count; i++) {
      const lane = ((i * 61) % 211) / 211
      const fall = (time * (1.5 + (i % 5) * 0.2) + ((i * 83) % 197) / 197) % 1
      const long = 26 + (i % 4) * 10
      const x = view.x + lane * (view.width + 120) - fall * 90
      const y = view.y - 40 + fall * (floor - view.y + 40 + (i % 6) * 9)
      this.lines.lineStyle(i % 3 ? 1.6 : 2.6, i % 3 ? 0x8fc3ee : 0xeaf5fb, (i % 3 ? 0.45 : 0.7) * alpha).lineBetween(x, y, x - long * 0.17, y + long)
      if (fall > 0.93) this.lines.lineStyle(1.6, 0xeaf5fb, 0.6 * alpha).strokeEllipse(x - 8, (i % 6) * 9, 18 * (fall - 0.9) * 10, 5)
    }
  }

  /** Lightning, black while that True Realm runs. */
  private bolt() {
    return `${this.world.player.imbue > 0 && varied(this.world, 'kuregumo', 0) ? 'dark' : 'bolt'}${Math.floor(Math.random() * 3)}`
  }

  private shade(i: number, x: number, size: number) {
    const image = (this.shades[i] ??= this.add.image(0, 0, 'shade').setDepth(4))
    image.setPosition(x, 3).setScale(size).setVisible(true)
  }

  private drawFoes() {
    const { foes } = this.world
    let icon = 0
    let shade = 1
    for (const foe of foes) {
      let image = this.foeImages.get(foe.key)
      if (!image) {
        image = this.add.image(0, 0, `who-${foe.id}`, 0).setOrigin(FRAME.footX / FRAME.w, FRAME.footY / FRAME.h).setDepth(foe.boss ? 9 : 10)
        this.foeImages.set(foe.key, image)
      }
      const { x, y } = this.spot(foe.key, foe.x, foe.y)
      const { size } = foe.type
      const scale = size / this.sheets.get(foe.id)!.detail
      const waiting = foe.state === 'windup'
      const move = foe.moves[foe.move]!
      // Trembles as it is about to strike
      const near = waiting && foe.t > move.windup - 12
      const tremble = near && this.options.motion === 'full' ? Math.sin(this.clock * 90) * 1.6 : 0
      image.setFrame(this.foeFrame(foe)).setPosition(x + tremble, y).setScale(scale * foe.face, scale).setAlpha(foe.state === 'dead' ? Math.max(0, 1 - foe.t / 40) : 1)
      if (foe.state === 'flinch' && foe.t < 5) image.setTintFill(0xebe7df)
      else if (near && Math.floor(this.clock * 20) % 2 && this.options.motion !== 'none') image.setTint(0xffd9c0)
      else if (foe.status.frozen > 0) image.setTint(0xa9d8ee)
      else image.clearTint()
      if (!alive(foe)) continue
      this.shade(shade++, x, size)

      const top = y - tall(foe) - 18
      if (waiting) this.telegraph(foe, x, y, top, move.windup)
      if (foe.status.frozen > 0) this.icon(icon++, 'ice', x, y - 45 * size, size)
      if (foe.ward > 0) this.icon(icon++, 'ward', x, y - 48 * size, size)
      let slot = 0
      for (const status of ['stunned', 'burning', 'soaked', 'drunk', 'marked', 'blinded', 'slowed'] as const) {
        if (foe.status[status] <= 0 || slot > 3) continue
        this.icon(icon++, `is-${status}`, x - 24 + slot++ * 18, top - 8, 0.8)
      }
      if (foe.status.burning > 0 && Math.random() < 0.12 * this.density) this.fx.add({ key: 'flame', x: x + (Math.random() - 0.5) * 30, y: y - Math.random() * 70, life: 0.4, from: 0.35, to: 0.1, vy: -60, depth: 11 })
      if (!foe.boss && foe.hp < foe.maxHp) {
        this.lines.fillStyle(0x08080b, 0.85).fillRect(x - 22, top, 44, 6)
        this.lines.fillStyle(0xebe7df).fillRect(x - 21, top + 1, 42 * clamp(foe.hp / foe.maxHp, 0, 1), 4)
      }
    }
    for (const [key, image] of this.foeImages)
      if (!foes.some((foe) => foe.key === key)) {
        image.destroy()
        this.foeImages.delete(key)
      }
    for (const image of this.icons.slice(icon)) image.setVisible(false)
    for (const image of this.shades.slice(shade)) image.setVisible(false)
  }

  private icon(i: number, key: string, x: number, y: number, size: number) {
    const image = (this.icons[i] ??= this.add.image(0, 0, key).setDepth(12))
    image.setTexture(key).setPosition(x, y).setScale(size / 2).setVisible(true)
  }

  private foeFrame(foe: Foe) {
    const strip = (name: string, i: number) => this.frame(foe.id, name, i)
    switch (foe.state) {
      case 'windup':
        return strip('windup', foe.t < 8 ? 0 : 1)
      case 'strike':
        return foe.moves[foe.move]!.kind === 'leap' && foe.vy > 0 ? strip('windup', 1) : strip('strike', 0)
      case 'recover':
        return foe.t < 14 ? strip('strike', 0) : strip('idle', 0)
      case 'flinch':
        return strip('hurt', 0)
      case 'dead':
        return strip('down', foe.t < 10 ? 0 : 1)
      default:
        return Math.abs(foe.vx) > 0.2 ? strip('walk', (this.clock * 3.2 * foe.type.speed + foe.key) % 8) : strip('idle', (this.clock * 2 + foe.key) % 2)
    }
  }

  /** Shows what is coming, by shape as well as color: a filling mark, and where it will reach. */
  private telegraph(foe: Foe, x: number, y: number, top: number, windup: number) {
    const move = foe.moves[foe.move]!
    const k = clamp(foe.t / windup, 0, 1)
    const g = this.lines
    g.lineStyle(2, 0xebe7df, 0.35 + k * 0.5)
    if (move.kind === 'cut') {
      const reach = move.reach! * foe.face
      g.lineBetween(x, y + 6, x + reach, y + 6)
      g.lineBetween(x + reach, y - 6, x + reach, y + 6)
      g.lineStyle(5, 0xebe7df, 0.9).lineBetween(x, y + 6, x + reach * k, y + 6)
    } else if (move.kind === 'rush') for (let i = 0; i < 4 * k; i++) {
      const at = x + foe.face * (50 + i * 34)
      g.lineBetween(at, y - 58, at + foe.face * 14, y - 46).lineBetween(at + foe.face * 14, y - 46, at, y - 34)
    }
    this.fx.add({ key: 'mark', x, y: top - 22, life: 0, from: 0.35 + k * 0.6, fade: 1, rotate: k * 1.57, depth: 14 })
  }

  private drawShots() {
    const { shots } = this.world
    for (const shot of shots) {
      const { x, y } = this.spot(shot.key, shot.x, shot.y)
      if (shot.wait > 0) {
        this.warnShot(shot)
        continue
      }
      let image = this.shotImages.get(shot.key)
      if (!image) {
        image = this.add.image(x, y, 'ink').setDepth(12)
        this.shotImages.set(shot.key, image)
      }
      this.dressShot(image, shot, x, y)
    }
    for (const [key, image] of this.shotImages)
      if (!shots.some((shot) => shot.key === key)) {
        image.destroy()
        this.shotImages.delete(key)
      }
  }

  private warnShot({ kind, x, y, w, wait }: Shot) {
    const g = this.lines
    if (kind === 'drop') {
      const k = clamp(1 - wait / 46, 0, 1)
      const flat = y > 100 ? 0 : -y
      g.lineStyle(2.5, 0xebe7df, 0.4 + k * 0.5).strokeEllipse(x, flat, w * 2.4, w * 0.7)
      g.fillStyle(0xebe7df, 0.28).fillEllipse(x, flat, w * 2.4 * k, w * 0.7 * k)
    } else if (kind === 'quake') g.lineStyle(3, 0xebe7df, 0.7).lineBetween(x - 20, 2, x + 20, 2)
  }

  private dressShot(image: GameObjects.Image, shot: Shot, x: number, y: number) {
    const { kind, vx, vy } = shot
    const way = vx < 0 ? -1 : 1
    const beat = Math.floor(this.clock * 12) % 2 === 0
    const angle = Math.atan2(-vy, vx)
    const set = (key: string, size: number, rotate = 0) => image.setTexture(key).setScale(size * (this.details.get(key) ?? 1)).setRotation(rotate)
    image.setPosition(x, y)
    switch (kind) {
      case 'fish':
        set(beat ? 'fishBlack' : 'fishBlack2', (shot.damage > 15 ? 1.05 : 0.7) * 0.9, angle)
        this.fx.add({ key: 'slash', x: x + way * 26, y, life: 0, from: shot.damage > 15 ? 0.85 : 0.6, fade: 1, flip: way < 0, depth: 11 })
        if (this.density > 0 && Math.random() < 0.3 * this.density) this.fx.add({ key: 'ink', x: x - way * 60, y: y + (Math.random() - 0.5) * 40, life: 0.5, from: 0.5, to: 0.1, vx: -way * 40, vy: 30 })
        break
      case 'shoal':
        set(beat ? 'fishBlack' : 'fishBlack2', 0.72, angle)
        // Swells just before it bursts
        if (shot.life < 7) image.setScale(image.scaleX * (1 + (7 - shot.life) * 0.05)).setTint(0xffd9c0)
        break
      case 'return':
        set('fishRed', 1.5, angle)
        break
      case 'wave':
        set('slash2', 0.75).setFlipX(way < 0)
        break
      case 'dragonfly':
        set(`dragonfly${shot.w > 40 ? 'Red' : ''}${beat ? '' : '2'}`, shot.w > 40 ? 1.5 : shot.vx * way > 30 ? 0.66 : 0.5, angle)
        if (shot.w > 40) {
          this.fx.add({ key: 'streak', x: x - way * 110, y, life: 0.2, from: 1.6, to: 0.6, wide: 2, flip: way < 0, fade: 0.2, depth: 11 })
        }
        break
      case 'segment':
        set('segmentHead', 1.25, angle)
        for (const i of [1, 2, 3]) this.fx.add({ key: 'segment', x: x - Math.cos(angle) * i * 24, y: y - Math.sin(angle) * i * 24, life: 0, from: 1.25, fade: 1, rotate: angle, depth: 11 })
        break
      case 'flood':
        set('flood', 1.15).setFlipX(way < 0).setPosition(x, -108)
        break
      case 'spike': {
        const grow = clamp((34 - shot.life) / 5, 0.2, 1) * clamp(shot.life / 6, 0, 1)
        set('spike', 1).setPosition(x, -38 * grow)
        image.scaleY *= grow
        break
      }
      case 'arrow':
        set('arrow', 1.1, angle)
        break
      case 'lantern':
        set('lantern', 1, Math.sin(this.clock * 8) * 0.4)
        break
      case 'drop':
        // The burst a cinder foe leaves has no falling part
        if (vy === 0) set('flame', 2.2)
        else set('rock', 0.95, this.clock * 5)
        break
      case 'quake':
        set('quake', 0.95).setPosition(x, -20 - (beat ? 3 : 0)).setFlipX(way < 0)
    }
  }

  private drawZones() {
    const { zones } = this.world
    for (const zone of zones) {
      let images = this.zoneImages.get(zone.key)
      if (!images) {
        images = this.dressZone(zone)
        this.zoneImages.set(zone.key, images)
      }
      const opened = 1 - (1 - clamp(zone.t / 16, 0, 1)) ** 3
      const alpha = Math.min(1, zone.life / 30)
      images.forEach((image, i) => {
        image.setAlpha(alpha * (zone.kind === 'smoke' ? 0.8 : 1))
        if (zone.kind === 'bed') return
        if (zone.kind === 'smoke') image.setScale((opened * Math.min(1, zone.w / 110) * (0.85 + 0.08 * Math.sin(this.clock * 1.6 + i * 2))) / 1.5).setX(zone.x + (i - 1) * 78 * Math.min(1, zone.w / 110) + Math.sin(this.clock * 0.9 + i) * 8)
        else if (zone.kind === 'lily') image.setPosition(zone.x, i ? 0 : -165).setScale((opened * (i ? 0.5 : (2.3 * zone.w) / 210) * (1 + (zone.t % 34 > 28 ? 0.08 : 0))) / 2).setRotation(i ? this.clock + i : Math.sin(this.clock * 0.7) * 0.06)
        else if (zone.kind === 'pool') image.setScale(((zone.w / 300) * opened * (1 + 0.03 * Math.sin(this.clock * 5))) / 2, (1.2 * opened) / 2)
        else if (zone.kind === 'kodoku') image.setScale(((zone.w / 300) * opened * (1 + 0.02 * Math.sin(this.clock * 3))) / 2, (Math.min(1.25, zone.w / 300) * opened) / 2)
        else image.setScale(((zone.w / 146) * opened) / 2)
      })
      if (zone.kind === 'bed') this.drawBed(zone, images, alpha)
      if (zone.kind === 'lily') for (const [i, image] of images.entries()) if (i) image.setPosition(zone.x + Math.cos(this.clock * 0.9 + i * 1.26) * zone.w, -26 - 20 * Math.sin(this.clock * 1.7 + i * 2))
    }
    for (const zone of zones) {
      if (zone.kind !== 'pool' || this.density === 0) continue
      // Spray circling inwards
      for (const i of [0, 1, 2]) {
        const a = this.clock * 5 + i * 2.1
        const far = zone.w * (0.95 - ((this.clock * 0.7 + i / 3) % 1) * 0.8)
        this.fx.add({ key: 'drop', x: zone.x + Math.cos(a) * far, y: 4 + Math.sin(a) * far * 0.17, life: 0.25, from: 1.1, to: 0.4, rotate: a + Math.PI / 2, vy: -30, depth: Math.sin(a) > 0 ? 12 : 6 })
      }
    }
    for (const [key, images] of this.zoneImages)
      if (!zones.some((zone) => zone.key === key)) {
        for (const image of images) image.destroy()
        this.zoneImages.delete(key)
      }
  }

  /** Yuri: lilies open one after another as the bed creeps outwards, and snap at whoever stands in it. */
  private drawBed(zone: Zone, images: GameObjects.Image[], alpha: number) {
    const still = this.options.motion === 'none'
    const t = zone.t + (still ? 0 : this.between)
    const snap = Math.max(0, 1 - ((t + 1) % BED.every) / 7)
    images.forEach((image, i) => {
      const { off, high, size } = bedSpot(i)
      // Ticks since the edge of the bed got here
      const since = t - ((Math.abs(off) - BED.from) / (BED.to - BED.from)) * BED.creeps
      const open = clamp(since / 12, 0, 1)
      const grown = 1 - (1 - open) ** 3 + (still ? 0 : Math.sin(open * Math.PI) * 0.25)
      const sway = still ? 0 : Math.sin(this.clock * 2.4 + i * 1.7)
      const scale = (size * grown * (1 + snap * 0.22)) / 2
      image.setAlpha(alpha).setPosition(zone.x + off + sway * 3, -high * grown).setScale(scale, scale * 0.72).setRotation(sway * 0.12 + (off / BED.to) * 0.5)
      if (open > 0) this.lines.lineStyle(3, 0x5c7a52, alpha).lineBetween(zone.x + off, 2, image.x, image.y)
      // The edge throws up petals as it creeps on
      if (open > 0 && open < 0.4 && Math.random() < 0.3 * this.density) this.fx.add({ key: 'petal', x: image.x, y: image.y, life: 0.7, from: 0.8, to: 0.3, vx: Math.sign(off) * 90, vy: -170, gravity: 420, spin: 6, rotate: i })
    })
    if (snap < 0.9 || this.cutAt === zone.t) return
    this.cutAt = zone.t
    for (const foe of this.world.foes)
      if (alive(foe) && Math.abs(foe.x - zone.x) < zone.w + 10 && foe.y <= zone.h)
        for (const way of [-1, 1]) this.fx.add({ key: 'streak', x: foe.x, y: -foe.y - 34, life: 0.2, from: 1.5, to: 0.9, wide: 1.2, rotate: way * 0.8, vy: way * 60, fade: 0.4, depth: 13 })
  }

  private dressZone({ kind, x }: Zone): GameObjects.Image[] {
    switch (kind) {
      case 'kodoku':
        return [this.add.image(x, 5, 'kodoku').setDepth(3.8)]
      case 'pool':
        return [this.add.image(x, 5, 'pool').setDepth(3.8)]
      case 'snare':
        return [this.add.image(x, 3, 'snare').setDepth(6)]
      case 'smoke':
        return [0, 1, 2].map((i) => this.add.image(x + (i - 1) * 78, -46 - (i % 2) * 26, 'smoke').setDepth(i === 1 ? 7 : 12))
      case 'bed':
        return Array.from({ length: BLOOMS }, (_, i) => this.add.image(x + bedSpot(i).off, 0, 'lily').setDepth(i % 3 ? 6 + i / 100 : 12).setTint(i % 4 === 2 ? 0xf6c3d6 : 0xffffff).setScale(0))
      case 'lily':
        return [this.add.image(x, -165, 'lily').setDepth(6), ...[1, 2, 3, 4, 5].map(() => this.add.image(x, 0, 'petal').setDepth(12))]
    }
  }

  private follow(dt: number) {
    const camera = this.cameras.main
    const { player, stretch, phase } = this.world
    this.punch = this.options.motion === 'full' ? this.punch * Math.exp(-dt * 11) : 0
    camera.setZoom(this.zoom * (1 + this.punch))
    const [w, h] = [camera.width / camera.zoom, camera.height / camera.zoom]
    const left = stretch * STAGE + w / 2
    const right = (stretch + (phase === 'open' ? 2 : 1)) * STAGE - w / 2
    // Looks a little further ahead the faster the player goes, and turns round gently
    const lead = player.face * 42 + clamp(player.vx, -6, 6) * 9
    this.ahead += (lead - this.ahead) * (1 - Math.exp(-dt * 3.2))
    const want = clamp(this.spot(0, player.x, player.y).x + this.ahead, left, Math.max(left, right))
    this.cameraX += (want - this.cameraX) * (1 - Math.exp(-dt * 9))
    this.shake = this.options.motion === 'full' ? Math.max(0, this.shake - dt * 28) : 0
    const x = this.cameraX + (Math.random() - 0.5) * this.shake
    const y = -(GROUND_AT - 0.5) * h + (Math.random() - 0.5) * this.shake
    camera.centerOn(x, y)
    this.sun.setPosition(x + w * 0.2 - (this.cameraX - STAGE / 2) * 0.03, y - h * 0.12)
    for (const [layer, speed] of [[this.far, 0.18], [this.near, 0.45]] as const) layer.setPosition(x, 0).setSize(w + 4, LAYER.h).setTilePosition(this.cameraX * speed - w / 2 + 2048, 0)
    // Points to enemies out of view, which matters most on a narrow screen
    for (const foe of this.world.foes) {
      const side = foe.x < x - w / 2 - 10 ? -1 : foe.x > x + w / 2 + 10 ? 1 : 0
      if (!side || !alive(foe)) continue
      const at = x + side * (w / 2 - 10)
      this.lines.fillStyle(0xebe7df, foe.state === 'windup' ? 1 : 0.55).fillTriangle(at, -foe.y - 50, at - side * 16, -foe.y - 62, at - side * 16, -foe.y - 38)
    }
    this.flash.setPosition(x, y).setSize(w + 20, h + 20)
    if (this.flash.alpha > 0) this.flash.alpha = Math.max(0, this.flash.alpha - dt * 2.4)
  }

  private jolt(amount: number) {
    this.shake = Math.max(this.shake, amount)
  }

  private number(x: number, y: number, amount: number, strong: boolean, tint?: number) {
    const digits = String(amount)
    const size = strong ? 1 : 0.7
    const drift = (Math.random() - 0.5) * 60
    for (const [i, digit] of [...digits].entries())
      this.fx.add({ key: `digit${digit}`, x: x + (i - (digits.length - 1) / 2) * 15 * size, y: y - 20, life: 0.6, from: size * 1.3, to: size, vy: -110, vx: drift, gravity: 240, depth: 15, tint })
  }

  private scatter(key: string, count: number, x: number, y: number, speed: number, size: number, life = 0.6, gravity = 500) {
    for (let i = 0; i < Math.round(count * this.density); i++) {
      const a = Math.random() * Math.PI * 2
      const v = speed * (0.4 + Math.random() * 0.6)
      this.fx.add({ key, x, y, life: life * (0.6 + Math.random() * 0.4), from: size * (0.6 + Math.random() * 0.6), to: size * 0.2, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.4, gravity, spin: (Math.random() - 0.5) * 12, rotate: a })
    }
  }

  /** Streaks flying away from the player's side of a hit. */
  private sparks(x: number, y: number, count: number, speed: number) {
    const way = x < this.world.player.x ? Math.PI : 0
    for (let i = 0; i < Math.round(count * this.density); i++) {
      const a = way + (Math.random() - 0.5) * 2
      const v = speed * (0.5 + Math.random() * 0.5)
      this.fx.add({ key: 'streak', x: x + Math.cos(a) * 16, y: y + Math.sin(a) * 16, life: 0.16 + Math.random() * 0.1, from: 0.7, to: 0.2, vx: Math.cos(a) * v, vy: Math.sin(a) * v, rotate: a, fade: 0.4 })
    }
  }

  /** Starts sounds ahead of what they belong to, so that both peak at once. */
  private announce() {
    const { sound } = this.options
    const { player: p, kit, run } = this.world
    if (p.state === 'cast') {
      const ability = kit.abilities[p.step as 0 | 1 | 2]
      if (p.t < ability.windup && (!this.drawing || p.t < this.drawing.t)) {
        const file = techniqueFile(run.blade, ability)
        this.drawing = { t: p.t, file: sound.playFile(file, 1, (ability.windup - p.t) * TICK + (lands[file] ?? 0)) ? file : null }
      } else if (this.drawing) this.drawing.t = p.t
    } else if (this.drawing) {
      // Struck before it took effect, so it isn't heard either
      if (this.drawing.file) sound.silence(this.drawing.file)
      this.drawing = null
    }
    const left = p.crows * TICK
    if (left > 0 && left <= moments.feathers! && !this.closing) this.closing = sound.playFile('feathers', 1, left)
  }

  private show(event: GameEvent) {
    const { fx, options } = this
    const { sound } = options
    switch (event.type) {
      case 'slash': {
        const { x, y, face, reach, step: which } = event
        const size = reach / 100
        const tilt = [0.25, -0.3, 0.75, 0.4][which]!
        fx.add({ key: which === 2 ? 'slash2' : 'slash', x: x + face * reach * 0.45, y: -y - 48, life: which === 2 ? 0.26 : 0.18, from: size * 0.78, to: size * (which === 2 ? 1.2 : 1), flip: face < 0, rotate: face * tilt, spin: face * (which === 1 ? -2.4 : 2.4), vx: face * 90, tall: which === 1 ? -1 : 1, fade: 0.35 })
        // A thinner second stroke chases the first
        if (this.density > 0) fx.add({ key: which === 2 ? 'slash' : 'slash2', x: x + face * reach * 0.36, y: -y - 48, life: 0.24, from: size * 0.7, to: size * 1.12, wide: 0.62, alpha: 0.55, delay: 0.035, flip: face < 0, rotate: face * (tilt - (which === 1 ? -0.3 : 0.3)), spin: face * (which === 1 ? -2.4 : 2.4), vx: face * 90, tall: which === 1 ? -1 : 1, fade: 0.1, depth: 12.9 })
        if (which === 2) for (let i = 0; i < Math.round(3 * this.density); i++) fx.add({ key: 'dust', x: x + face * (30 + i * 26), y: -y - 5, life: 0.35, from: 0.08, to: 0.26, tall: 0.6, alpha: 0.5, vx: face * (120 - i * 20), fade: 0, delay: 0.03 * i, depth: 9 })
        if (this.world.player.wind > 0) this.scatter('feather', 4, x + face * 50, -y - 48, 200, 0.7, 0.7, 180)
        // The third slash of a combo is the heavy one
        sound.play('slash', `slash-${[1, 3, 2, 1][which]}`)
        break
      }
      case 'hit':
        this.number(event.x, -event.y - 30, event.amount, event.strong)
        fx.add({ key: 'mark', x: event.x, y: -event.y, life: 0.14, from: event.strong ? 1.5 : 0.9, to: 0.4, rotate: Math.random() * 3, tall: 1.4 })
        this.scatter('ink', event.strong ? 7 : 3, event.x, -event.y, 260, 0.4)
        this.sparks(event.x, -event.y, event.strong ? 7 : 3, event.strong ? 520 : 340)
        if (event.strong) {
          fx.add({ key: 'ring', x: event.x, y: -event.y, life: 0.22, from: 0.12, to: 0.5, alpha: 0.8, fade: 0.2 })
          this.punch = Math.max(this.punch, 0.018)
          this.jolt(7)
        }
        sound.play(event.strong ? 'heavy' : 'hit', 'hit')
        break
      case 'hurt':
        this.number(event.x, -event.y - 40, event.amount, true, 0xff8f80)
        this.scatter('ink', 8, event.x, -event.y, 300, 0.5)
        this.jolt(12)
        sound.play('hurt', 'hurt')
        break
      case 'heal':
        fx.add({ key: 'ring', x: event.x, y: -event.y + 44, life: 0.4, from: 0.2, to: 0.5, alpha: 0.8 })
        break
      case 'ward':
      case 'block':
        fx.add({ key: 'ring', x: event.x, y: -event.y, life: 0.3, from: 0.25, to: 0.6 })
        sound.play('block')
        break
      case 'warn':
        sound.play('warn')
        break
      case 'jump':
      case 'dash':
        if (event.type === 'jump') this.spring = 0.15
        else if (this.density > 0) for (const high of [22, 48, 70]) fx.add({ key: 'streak', x: event.x - this.world.player.face * 20, y: -event.y - high, life: 0.24, from: 1.1, to: 0.7, wide: 1.8, alpha: 0.6, vx: -this.world.player.face * 160, fade: 0.2, depth: 9 })
        fx.add({ key: 'dust', x: event.x, y: -event.y - 6, life: 0.4, from: 0.1, to: 0.42, tall: 0.6, alpha: 0.5, fade: 0, depth: 9 })
        sound.play(event.type, event.type)
        break
      case 'blink':
        fx.add({ key: 'dust', x: event.x, y: -event.y, life: 0.5, from: 0.3, to: 0.9, fade: 0.1 })
        break
      case 'arrive':
        if (event.big) {
          this.jolt(10)
          sound.playFile('boss')
        }
        break
      case 'beaten':
        // Defeated fighters go up in ink and smoke
        fx.add({ key: 'dust', x: event.x, y: -event.y, life: 0.7, from: 0.3, to: event.big ? 2 : 0.95, fade: 0.1, delay: 0.15 })
        fx.add({ key: 'mark', x: event.x, y: -event.y, life: 0.24, from: event.big ? 5 : 2.4, to: 0.3, rotate: 0.4, spin: 3, fade: 0.6 })
        if (this.density > 0) fx.add({ key: 'ring', x: event.x, y: -event.y, life: 0.4, from: 0.15, to: event.big ? 1.6 : 0.7, alpha: 0.8, fade: 0.2 })
        this.punch = Math.max(this.punch, event.big ? 0.05 : 0.02)
        this.scatter('ink', event.big ? 26 : 9, event.x, -event.y, event.big ? 520 : 300, 0.8, 0.9)
        if (event.big) {
          this.jolt(22)
          if (options.motion === 'full') this.flash.setAlpha(0.35)
        }
        sound.play('beaten')
        break
      case 'cast':
        // Its file covers what the technique sets off right away
        if (this.drawing?.file || sound.playFile(techniqueFile(this.world.run.blade, this.world.kit.abilities[event.slot as 0 | 1 | 2]))) this.voiced = this.clock + 0.3
        this.drawing = null
        break
      case 'realm':
        this.called = { name: this.world.kit.abilities[event.slot as 0 | 1 | 2].realm ?? '', until: this.clock + 1.5 }
        fx.add({ key: 'ring', x: event.x, y: -event.y, life: 0.45, from: 0.2, to: 1.5, spin: 3 })
        this.scatter('ink', 16, event.x, -event.y, 460, 0.7, 0.8)
        if (options.motion === 'full') this.flash.setAlpha(0.3)
        this.jolt(16)
        if (this.clock >= this.voiced) sound.play('realm')
        break
      case 'burst':
        this.burst(event)
    }
  }

  private burst({ kind, x, y, face, r, toX, toY }: Extract<GameEvent, { type: 'burst' }>) {
    const { fx, options } = this
    const up = -y
    const blow = (key: string, count: number, spread: number, size: number, life: number) => {
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + 0.3
        fx.add({ key, x: x + Math.cos(a) * spread * 0.3, y: up + Math.sin(a) * spread * 0.2, life: life * (0.8 + (i % 3) * 0.15), from: size * 0.3, to: size, vx: Math.cos(a) * spread, vy: Math.sin(a) * spread * 0.5, rotate: a, fade: 0.3 })
      }
    }
    const some = (count: number) => Math.max(2, Math.round(count * (0.4 + this.density * 0.6)))
    const own = kind === 'mimosa' ? 'bloom' : kind === 'flames' && this.world.run.realms.includes('tobimune-2-b') ? 'black-fire' : kind === 'shatter' || kind === 'feathers' ? kind : null
    const layered = (own === 'feathers' && this.closing) || (own !== null && options.sound.playFile(own, this.clock < this.voiced ? 0.5 : 1))
    if (own === 'feathers') this.closing = false
    if (kind === 'parry') options.sound.play('parry', 'parry')
    else if (!layered && this.clock >= this.voiced && kind !== 'sap' && kind !== 'spark') options.sound.play(['cloak', 'flames', 'call', 'mukade', 'kodoku', 'pool', 'wither', 'night', 'feathers', 'mimosa', 'boost'].includes(kind) ? 'special' : ['land', 'plunge', 'cinder', 'bolt', 'erupt', 'shatter', 'shoal'].includes(kind) ? 'heavy' : 'cast', kind === 'land' || kind === 'plunge' ? 'thud' : undefined)
    switch (kind) {
      case 'bolt':
        fx.add({ key: this.bolt(), x, y: up + 6, life: 0.32, originY: 1, fade: 0.45, flip: Math.random() < 0.5 })
        this.scatter('mark', 5, x, up - 10, 280, 0.35, 0.4)
        this.jolt(8)
        break
      case 'crow':
        for (let i = 0; i < some(4); i++) fx.add({ key: i % 2 ? 'crow' : 'crow2', x, y: up, life: 0.6, from: 0.42, to: 0.3, vx: (i % 2 ? 1 : -1) * (120 + i * 60), vy: -90 - i * 45, flip: i % 2 === 0, fade: 0.3 })
        this.scatter('feather', 12, x, up, 260, 0.8, 1, 220)
        break
      case 'eyes': {
        const camera = this.cameras.main
        const sky = camera.worldView.y + camera.worldView.height * 0.22
        for (const s of [-1, 1]) fx.add({ key: 'eye', x: this.cameraX + s * 130, y: sky, life: 1.5, from: 1.1, to: 1.3, flip: s < 0, fade: 0.6, depth: 3.5 })
        break
      }
      case 'cloak':
        blow('fishMixed', 3, 220, 0.6, 0.6)
        fx.add({ key: 'ring', x, y: up, life: 0.5, from: 0.3, to: 1.3 })
        this.jolt(8)
        break
      case 'aka':
        fx.add({ key: 'ring', x, y: up, life: 0.4, from: 0.3, to: 1 })
        break
      case 'lily':
        fx.add({ key: 'lily', x, y: up, life: 0.5, from: 0.3, to: r / 68, spin: face * 1.6, fade: 0.45, tint: this.world.player.imbue > 0 && varied(this.world, 'koyoi', 0) ? BLACK : undefined })
        this.scatter('petal', 10, x, up, 320, 0.9, 0.9, 260)
        break
      case 'smoke':
        fx.add({ key: 'puff', x, y: up - 20, life: 0.4, from: 0.5, to: 1.6, fade: 0.2 })
        this.scatter('puff', 6, x, up, 240, 0.3, 0.8, 100)
        break
      case 'haze':
        blow('haze', some(5), 130, 0.85, 0.75)
        fx.add({ key: 'fan', x: x - face * 70, y: up, life: 0.35, from: 0.6, to: 0.9, rotate: face * 0.9, spin: face * 2 })
        break
      case 'dance':
        for (let i = 0; i < 3; i++) fx.add({ key: 'fan', x: x + (i - 1) * 60, y: up - 30 - (i % 2) * 30, life: 0.8, from: 0.5, to: 0.75, rotate: i * 2, spin: 9 })
        fx.add({ key: 'ring', x, y: up, life: 0.5, from: 1.6, to: 0.2 })
        break
      case 'call': {
        const view = this.cameras.main.worldView
        for (let i = 0; i < some(9); i++) fx.add({ key: i % 3 ? 'cup' : 'fan', x: view.x + ((i + 0.5) / some(9)) * view.width, y: view.y - 20, life: 0.85, from: 0.9, vy: 360, gravity: 700, spin: 5 - i, delay: (i % 4) * 0.05, fade: 0.8 })
        blow('haze', some(6), 420, 1.5, 0.9)
        this.jolt(16)
        break
      }
      case 'steam':
      case 'thorn':
        blow('dust', some(5), 170, 0.6, 0.5)
        fx.add({ key: 'ring', x, y: up, life: 0.35, from: 0.3, to: r / 118 })
        break
      case 'plunge':
      case 'land':
        for (const s of [-1, 1]) for (let i = 0; i < 2; i++) fx.add({ key: 'dust', x: x + s * (30 + i * 50), y: up - 8, life: 0.5, from: 0.2, to: 0.5, vx: s * 120, fade: 0.1, depth: 12 })
        this.scatter('rock', 5, x, up - 10, 300, 0.3, 0.6, 900)
        this.jolt(14)
        break
      case 'cinder':
        fx.add({ key: 'flame', x, y: up - 24, life: 0.35, from: 0.8, to: 1.5, fade: 0.2 })
        fx.add({ key: 'dust', x, y: up - 20, life: 0.5, from: 0.2, to: 0.6, fade: 0.1 })
        break
      case 'spark':
        if (toX === undefined || toY === undefined) break
        fx.add({ key: 'slash2', x: (x + toX) / 2, y: (up - toY) / 2, life: 0.18, from: 0.3, wide: 0.4, tall: Math.hypot(toX - x, toY - y) / 46, rotate: Math.atan2(-toY - up, toX - x) + Math.PI / 2 })
        break
      case 'flames':
        for (let i = 0; i < some(12); i++) {
          const side = (i / (some(12) - 1) - 0.5) * 2
          fx.add({ key: 'flame', x: x + side * 60, y: up - 20, life: 0.5 + (i % 3) * 0.12, from: 0.75, to: 0.15, vx: side * 170, vy: -230 + Math.abs(side) * 130, gravity: 160, fade: 0.4 })
        }
        fx.add({ key: 'ring', x, y: up - 50, life: 0.45, from: 0.2, to: 1.3, fade: 0.2 })
        this.punch = Math.max(this.punch, 0.04)
        this.jolt(8)
        break
      case 'erupt':
        for (let i = 0; i < 4; i++) fx.add({ key: i === 3 ? 'segmentHead' : 'segment', x, y: up + 6, life: 0.55, from: 1.2, vy: -300 - i * 70, gravity: 900, rotate: -Math.PI / 2, fade: 0.6, depth: 11 })
        fx.add({ key: 'dust', x, y: up - 8, life: 0.45, from: 0.2, to: 0.7, fade: 0.1, depth: 12 })
        this.jolt(9)
        break
      case 'pool':
        fx.add({ key: 'ring', x, y: up, life: 0.6, from: 2.6, to: 0.3, tall: 0.3 })
        this.jolt(10)
        break
      case 'night':
        for (const s of [-1, 1]) fx.add({ key: 'eye', x: this.cameraX + s * 130, y: this.cameras.main.worldView.y + this.cameras.main.worldView.height * 0.22, life: 0.5, from: 1.2, tall: 0.12, flip: s < 0, fade: 0.3, depth: 3.5 })
        this.jolt(8)
        break
      case 'wither': {
        const view = this.cameras.main.worldView
        fx.add({ key: 'lily', x, y: up, life: 0.9, from: 0.6, to: view.width / 130, spin: 0.8, alpha: 0.9, fade: 0.35, depth: 6 })
        this.scatter('petal', 26, x, up, 700, 1.2, 1.3, 260)
        this.punch = Math.max(this.punch, 0.06)
        this.jolt(20)
        break
      }
      case 'shoal':
        // The goldfish bursts into a handful of small slashes
        for (let i = 0; i < some(5); i++) {
          const a = (i / some(5)) * Math.PI * 2 + x
          fx.add({ key: i % 2 ? 'slash' : 'slash2', x: x + Math.cos(a) * r * 0.45, y: up + Math.sin(a) * r * 0.4, life: 0.26, from: 0.3, to: 0.62, wide: 0.7, vx: Math.cos(a) * 130, vy: Math.sin(a) * 110, rotate: a, spin: 3, delay: i * 0.018, fade: 0.35 })
        }
        this.scatter('ink', 6, x, up, 300, 0.6)
        this.jolt(5)
        break
      case 'shatter':
        fx.add({ key: 'mark', x, y: up, life: 0.22, from: 2.6, to: 0.5, rotate: 0.5, spin: 2 })
        fx.add({ key: 'ring', x, y: up, life: 0.3, from: 0.2, to: r / 118, tint: 0xcfe9f2 })
        for (let i = 0; i < some(9); i++) {
          const a = (i / some(9)) * Math.PI * 2 + 0.4
          const v = 260 + (i % 3) * 110
          fx.add({ key: 'shard', x: x + Math.cos(a) * 18, y: up + Math.sin(a) * 26, life: 0.55, from: 1.3 - (i % 3) * 0.25, to: 0.5, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, gravity: 900, rotate: a, spin: 9 - (i % 4) * 5, fade: 0.6 })
        }
        this.jolt(8)
        break
      case 'feathers': {
        const view = this.cameras.main.worldView
        for (let i = 0; i < some(60); i++) {
          const [across, down] = [((i * 61) % 97) / 97 - 0.5, ((i * 37) % 89) / 89 - 0.5]
          const far = Math.hypot(across, down) + 0.08
          fx.add({ key: 'plume', x: view.centerX + across * view.width, y: view.centerY + down * view.height, life: 0.7 + (i % 5) * 0.12, from: 1.3, to: 0.8, vx: (across / far) * 900, vy: (down / far) * 620, gravity: 260, rotate: i, spin: 7 - (i % 5) * 3, fade: 0.3, depth: 14 })
        }
        // One long cut through every enemy
        for (const foe of this.world.foes) if (foe.state !== 'arrive') fx.add({ key: 'streak', x: foe.x, y: -foe.y - tall(foe) / 2, life: 0.4, from: 3, to: 2, wide: 1.7, rotate: -0.5 + (foe.key % 3) * 0.5, fade: 0.4, depth: 15 })
        if (options.motion === 'full') this.flash.setAlpha(0.45)
        this.punch = Math.max(this.punch, 0.06)
        this.jolt(22)
        break
      }
      case 'mimosa':
        fx.add({ key: 'puff', x, y: up - 40, life: 0.5, from: 0.6, to: 4.4, spin: 0.6, fade: 0.55, depth: 12.5 })
        for (const [i, size] of [2.6, 1.7].entries()) fx.add({ key: 'ring', x, y: up - 40, life: 0.6, from: 0.3, to: size, delay: 0.1 * i, fade: 0.3 })
        for (let i = 0; i < some(22); i++) {
          const a = (i / some(22)) * Math.PI * 2
          const v = 420 + (i % 4) * 130
          fx.add({ key: 'puff', x, y: up - 40, life: 1 + (i % 3) * 0.2, from: 0.4, to: 0.12, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.7, gravity: 260, delay: 0.32, spin: 3, fade: 0.6 })
        }
        this.punch = Math.max(this.punch, 0.05)
        this.jolt(16)
        break
      case 'boost':
        blow('fishRed', 3, 260, 0.6, 0.6)
        fx.add({ key: 'ring', x, y: up, life: 0.5, from: 1.7, to: 0.3, tint: 0xffd27a })
        this.punch = Math.max(this.punch, 0.05)
        this.jolt(14)
        break
      case 'ashes':
        this.scatter('flameBlack', 9, x, up, 200, 0.5, 0.8, 200)
        fx.add({ key: 'dust', x, y: up, life: 0.7, from: 0.3, to: 0.9, fade: 0.1 })
        this.jolt(9)
        break
      case 'mukade':
        fx.add({ key: 'ring', x, y: up, life: 0.35, from: 0.3, to: 1.1 })
        this.jolt(12)
        break
      case 'parry':
        fx.add({ key: 'mark', x, y: up, life: 0.3, from: 3, to: 0.6, rotate: 0.4, spin: 2 })
        fx.add({ key: 'ring', x, y: up, life: 0.35, from: 0.2, to: r / 105 })
        this.scatter('drop', 9, x, up, 420, 0.7, 0.4, 700)
        this.jolt(9)
        break
      case 'kodoku':
        for (let i = 0; i < some(9); i++) fx.add({ key: 'mote', x: x + (i / (some(9) - 1) - 0.5) * r * 1.8, y: up, life: 0.7, from: 0.7, to: 0.2, vy: -110 - (i % 3) * 60, rotate: Math.PI / 2, delay: (i % 4) * 0.05 })
        this.jolt(12)
        break
      case 'sap':
        if (toX === undefined || toY === undefined) break
        for (let i = 0; i < some(3); i++) {
          const from = { x: x + (i - 1) * 16, y: up - (i % 2) * 18 }
          fx.add({ key: 'mote', ...from, life: 0.45, from: 0.7, to: 0.35, vx: (toX - from.x) / 0.45, vy: (-toY - from.y) / 0.45, rotate: Math.atan2(-toY - from.y, toX - from.x), delay: i * 0.07, fade: 0.8 })
        }
        break
      case 'ice':
    }
  }
}

/** The same detail art.ts draws each picture at. */
const detailOf = (key: string) =>
  key.startsWith('fish') || key.startsWith('bolt') || key.startsWith('dark') || key.startsWith('crow') || key.startsWith('dragonfly') || ['flood', 'smoke', 'haze', 'plume'].includes(key) ? 1.5 : ['dust', 'shade'].includes(key) ? 1 : 2
