import type { GameObjects, Textures } from 'phaser'
import type { Motion } from '../../../powers/motion'
import { alive, breathing, card, clamp, comboLasts, entering, floorAt, footing, gateOpen, isSealed, parryLasts, PETALS, realm, rifting, riftShare, sheathing, tall, united, varied } from '../sim/combat'
import { caught, covered, crawl } from '../sim/ground'
import { RECOVERS } from '../rules/juggle'
import { haste, risesFor } from '../sim/foes'
import type { Coach } from '../sim/coach'
import type { Foe, GameEvent, GiftKind, Player, Run, Shot, World, Zone } from '../sim/types'
import { BED, bedReach, BLOOMS, ICE, LILY, STREWN, WREATH } from '../sim/abilities'
import { createWorld, ENTERS, INTRO, SHADOW_INTRO, step, TICK } from '../sim/world'
import { bosses, foes as kinds, RIFT_OMEN, RIFT_POURS, RIFT_WINDS, type BossId, type FoeId, type MoveKind } from '../rules/foes'
import { chargeOf, FLURRY, LEAST } from '../rules/charge'
import { needed, slashLevel } from '../rules/growth'
import { POISE } from '../rules/parry'
import { aimOf, DRAW, gathersBy, lockOf, slashes } from '../sim/player'
import { castTimes, ECLOSION, IRON, RUSH } from '../rules/pool'
import { rankOf, timesOf } from '../rules/combo'
import { exitOf, isBossLevel, musicFor, STAGE, YARD, type LevelPlan } from '../rules/levels'
import { arrows, GOLD, guide, telegraph, warnSpot } from './signs'
import { hours, ledgeLook, PROPS } from './places'
import { drawGate, drawGateLight, GATE_LIGHT, lightGate } from './gate'
import { drawWeather } from './weather'
import { canvasOf, detailOf, drawArt, drawBackdrop, drawDigits, drawSheet, drawSun, drawThing, FIELD, FRAME, LAYER, tallOf, toNumber, type Sheet } from './art'
import { createEffects, type Effects } from './effects'
import { foeLooks, palettes, playerLook } from './looks'
import { beats, entrance, type Entrance } from './entrances'
import { bladeOf, drawFigure, edgeOf, things, type Look, type Pair } from './figure'
import { drawMoon, fieldTones } from './field'
import { createMeadow, drawMeadow, meadowDetail, type Meadow } from './meadow'
import { drawPeerless, peerlessDetail } from './peerless'
import { SHEATHING } from '../rules/sheathing'
import { createRift, riftLine } from './rift'
import { drawFloating } from './stagecraft'
import { createWings, type Wings } from './wings'
import { housedAt, stabs } from './charge'
import { createMover, flurryAt, full, steepness, sweepOf, thrusting } from './moves'
import { arrival } from './arrivals'
import { bossAct } from './bossMoves'
import { createGarden, drawWreath } from './garden'
import { actOf } from './foeMoves'
import { actingOf, actPose, FALL, settling, steady, type Act, type Stance } from './acting'
import { createBody } from './body'
import type { Pose } from './figure'
import { stand } from './poses'
import { band, BLUE, course, createBolts, DARK, dice, spark, type Joint } from './bolts'
import { bow, createSmears, floated, sample, spike, turned, type Fire, type Smear, type Vein } from './smears'
import { copyStrips, foeStrips } from './strips'
import { Scale, Scene } from './phaser'
import type { SoundKit } from './sound'
import { castFile, effectOf, lands, lingeringIn, wreathFile } from '../sounds'
import { moments } from '../../../sound/moments'
import { setOf } from '../../../sound/sets'

/** How many crescents make up the centipede's round slash. */
const CUTS = 10

/** What the page shows around the fight. */
export interface Hud {
  hp: number
  maxHp: number
  gauge: number
  /** How much of a charged attack is gathered, 0 to 1. */
  charge: number
  /** Parries in a row that still give strength, and the share of its time that is left. */
  poise: number
  poiseLeft: number
  /** Magatsumi's life pool, how far it has evolved, and whether the garden is open, and the share of Black Eclosion's rest that is left. Null for every other blade. */
  life: { pool: number; evo: number; open: boolean; rests: number } | null
  /** Share of each cooldown left, 0 when ready. */
  cooldowns: [number, number]
  score: number
  level: number
  combo: number
  /** The combo's place in `ranks`, what it multiplies the score by, and the share of its time that is left. */
  rank: number
  times: number
  comboLeft: number
  /** The player's own level, and how far they are to the next, 0 to 1. */
  grade: number
  learned: number
  /** Counts up with every level gained and every combo lost, so that both can be shown once. */
  grown: number
  lost: number
  /** A boss, or one of the rare strong enemies. Sealed ones can't be hurt for now. `doom` is how many seconds are left until The Peerless One cuts through everything, and `takes` the share of the player's health that would cost by now. */
  boss: { name: string; share: number; sealed: boolean; big: boolean; doom: number | null; takes: number } | null
  /** Someone is cutting through the screen: nothing else is to be seen. */
  cutting: boolean
  /** While a boss is being introduced. */
  intro: { name: string; title: string; special: boolean; shown: boolean } | null
  /** The loop that goes with this moment. */
  music: string
  phase: World['phase']
  /** A True Realm that was just called on. */
  realm: string | null
}

export interface SceneOptions {
  run: Run
  /** Plays the fight in place of the usual rules: the tutorial. */
  coach?: Coach
  motion: Motion
  sound: SoundKit
  held: () => number
  onHud: (hud: Hud) => void
  /** The buttons for the tick about to be played, until the run ends. */
  onTick: (held: number) => void
  onWon: () => void
  onOver: () => void
  /** Frames have kept coming late, or have been on time for a good while. */
  onStruggle: () => void
  onEase: () => void
  onFail: () => void
}

/** World units the view is tall, when the screen's shape allows it. */
const VIEW_TALL = 540
/** Where the ground sits in the view, from the top. */
const GROUND_AT = 0.81

/** Milliseconds of late frames after which there is less to draw, and of good ones after which there may be more again. */
const STRUGGLES = 1500
const EASES = 12000

/** How many kinds of fighters are kept drawn. Older ones are drawn again when they come back. */
const KEPT_SHEETS = 9

/** What an enemy's move sounds like as it is let go. */
const voices: Partial<Record<MoveKind, string>> = { cut: 'foe-swing', rush: 'foe-rush', shoot: 'foe-shoot', wisp: 'foe-wisp', lob: 'foe-cast', rain: 'foe-cast', sigil: 'foe-cast', drum: 'foe-cast', split: 'foe-cast', pull: 'foe-cast' }
/** The Peerless One's own. They start with the wind-up, so that both peak at once. */
const powers: Partial<Record<MoveKind, string>> = { needle: 'shadow-needle', swarm: 'shadow-swarm', web: 'shadow-snare', sigil: 'shadow-flutter', garden: 'shadow-garden', gale: 'shadow-gale', storm: 'shadow-storm', stance: 'shadow-stance', harvest: 'shadow-harvest', coil: 'shadow-coil', crimson: 'shadow-crimson' }

/** Halfway to white, so that whatever has this tint keeps its own light and dark. */
const mixed = (color: number) => ((color >> 1) & 0x7f7f7f) + 0x7f7f7f

/** Tint for the black lily: dark, but still readable against the background. */
const BLACK = 0x6f5587
/** Tobimune's fire, and the black one with embers along its edge. */
const FIRE: Fire = { edge: 0xb52a10, deep: 0xc9341a, mid: 0xf47a22, bright: 0xffd640 }
const BLACK_FIRE: Fire = { edge: 0xe2602c, deep: 0x4a1a16, mid: 0x15101a, bright: 0xb8361c }
/** Enten's three inks: black, red and white. */
const INKS = [0x0a090d, 0xd63a31, 0xfbf6ec] as const
/** A point on the blade, from its guard at 0 to its tip at 1, and so far to its side. */
type BladePoint = (k: number, off?: number) => { x: number; y: number; half: number; on: readonly [number, number] }
/** Magatsumi's strokes with each evolution. */
const STROKES = [
  { color: 0xa98ee0, core: 0xf3ecff, rim: 0x08080b },
  { color: 0x6f55ad, core: 0xcfbdf6, rim: 0x08080b },
  { color: 0x34254f, core: 0x9c82d8, rim: 0xb9a5ea },
  { color: 0x060508, core: 0x3f3060, rim: 0xd9ccf8 },
] as const

/** The most pixels a boss is drawn with for each one of the world. */
const BOSS_FINE = 1.6
/** Quick on their feet, so they run rather than walk. */
const runs = (foe: Pick<Foe, 'type'>) => foe.type.speed >= 2.7 && foe.type.size < 1.3

type Spot = { x: number; y: number }

/** Lilies in Yuri's bed, and where each grows. */
const LILIES = 30
const bedSpot = (i: number, reach: number) => {
  const stray = (n: number) => ((i * n) % 31) / 31
  // Every other one is up on a long stalk, as high as the bed reaches
  const high = i % 2 ? 62 + stray(11) * (BED.tall - 84) : 14 + stray(11) * 30
  return { off: ((i + 0.5) / LILIES - 0.5) * 2 * reach + (stray(17) - 0.5) * 12, high, size: (0.3 + stray(7) * 0.2) * (i % 2 ? 0.8 : 1) }
}

/** What comes off each blade as it swings. */
const sheds: Record<Run['blade'], { key: string; size: number; life: number; gravity: number; spin: number; tinted?: boolean }> = {
  enten: { key: 'ink', size: 0.42, life: 0.45, gravity: 620, spin: 3 },
  kuregumo: { key: 'drop', size: 0.8, life: 0.4, gravity: 700, spin: 0 },
  tobimune: { key: 'feather', size: 0.62, life: 0.75, gravity: 120, spin: 4 },
  magatsumi: { key: 'drop', size: 0.75, life: 0.55, gravity: 160, spin: 5, tinted: true },
  koyoi: { key: 'petal', size: 0.7, life: 0.75, gravity: 190, spin: 6 },
  kumeyuri: { key: 'dust', size: 0.13, life: 0.55, gravity: -60, spin: 1, tinted: true },
}

const giftTints: Record<GiftKind, number> = { heal: 0x9be0bd, gauge: 0xc3a8f2, might: 0xffb27a }

/** What the last blows did to an enemy, and the number they add up to. */
type Felt = { jar: number; flash: number; bar: number; sum: number; told: number; tolled: number; heavy: number; seep: boolean; stance: Stance }
/** Seconds without a hit after which an enemy's number is finished. */
const TALLIES = 1
/** Larger the more there is of it. */
const tollSize = ({ sum, seep }: Felt) => (seep ? 0.55 : 0.62) + Math.min(0.42, Math.sqrt(sum) * 0.012)

/** The cut through the screen, the sword going home, and what the cut then does: the player's, and The Peerless One's. */
const RIFT_FILES = {
  mine: { cut: 'magatsumi-eclosion-cut', sheath: 'magatsumi-eclosion-sheath', after: 'magatsumi-eclosion-after' },
  his: { cut: 'shadow-eclosion-cut', sheath: 'shadow-eclosion-sheath', after: 'shadow-eclosion-after' },
} as const

/** Seconds in which The Peerless One's wings grow back after his cut. */
const REGROWS = 3
/** Ticks after a cut in which the ink comes off the blade. */
const SHEDS = 11

/** Seconds until his cut lands, while it is on its way. */
const doomOf = (foe: Foe) => {
  const left = !alive(foe) || foe.state === 'rise' ? 0 : foe.doom > 0 ? foe.doom + RIFT_WINDS : rifting(foe) && foe.state === 'windup' ? RIFT_WINDS - foe.t : 0
  return left > 0 ? Math.ceil(left * TICK) : null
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
  private look!: Look
  private mover!: ReturnType<typeof createMover>
  /** Counts everything the player starts, and each time they leave the ground for a slash. */
  private round = 0
  private turn = 0
  /** Where the player was last drawn. */
  private stood: Spot = { x: 0, y: 0 }
  /** A boss is drawn afresh for every frame too. */
  private stage!: Textures.CanvasTexture
  private bossBody: ReturnType<typeof createBody> | null = null
  private bossRound = ''
  private bossEcho = 0
  /** How many attacks it has begun, so they can take turns, and what it did a frame ago. */
  private bossTurn = 0
  private bossWas = ''
  /** The point of what it holds. */
  private bossTip: Spot = { x: 0, y: 0 }
  /** How he stands once he holds a sword of his own, and the ink on it. */
  private bossPosed: Pose | null = null
  /** Whether the dark has closed in for a cut, whether the sword was home by the last frame, and the seconds to his cut by then. */
  private cutting = false
  private homed = false
  private doom: number | null = null
  private riftAura!: GameObjects.Graphics
  /** How much closer the view has moved, for whoever is being introduced. */
  private close = 0
  private smears!: ReturnType<typeof createSmears>
  private bolts!: ReturnType<typeof createBolts>
  private garden!: ReturnType<typeof createGarden>
  private rift!: ReturnType<typeof createRift>
  /** Whether the sound of his cut is on its way. */
  private foretold = false
  /** How long each enemy, and the player as 0, had been at what they do before the last step. */
  private timed = new Map<number, { state: string; t: number }>()
  /** How far the player is squashed (below 0) or stretched, and which way they have turned. */
  private spring = 0
  private turned = 1
  private aloft = false
  private ahead = 0
  private punch = 0
  private zoom = 1
  /** Pixels the player is drawn with for each one of the world. No more than the screen shows, since it is sent to the graphics card every frame. */
  private fine = 2
  /** Seconds the phoenix has been out, up to one. */
  private risen = 0
  private shades: GameObjects.Image[] = []
  private foeImages = new Map<number, GameObjects.Image>()
  private shotImages = new Map<number, GameObjects.Image>()
  private zoneImages = new Map<number, GameObjects.Image[]>()
  private cloneImages = new Map<number, GameObjects.Image>()
  private shelves!: GameObjects.Graphics
  private props!: GameObjects.TileSprite
  /** The gate at the end of a level, and how far it has opened. */
  private gate!: GameObjects.Graphics
  private opened = 0
  /** Its light and the shine on that, behind the player, and what is in front of them as they go in. */
  private light!: GameObjects.Image
  private shine!: GameObjects.Image
  private flare!: GameObjects.Image
  /** How far the player has gone into it. */
  private entered = 0
  private sky!: GameObjects.Image
  private gifts = new Map<number, GameObjects.Image>()
  /** Danger on the ground, under the fighters. */
  private below!: GameObjects.Graphics
  /** Health bars, warnings and arrows, above every effect. */
  private above!: GameObjects.Graphics
  private air!: GameObjects.Graphics
  /** How far each enemy is knocked back by the last hit, how long it flashes, and the health its bar still shows. */
  private felt = new Map<number, Felt>()
  private stepped = 0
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
  /** When the next bit of air is drawn into a charge, and the sound that is playing for it. */
  private gatherAt = 0
  private gathers = ''
  private gathered = 0
  private housed = false
  private told: World['phase'] | null = null
  private slow = 0
  private smooth = 0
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
  private posed: Pose = stand
  /** How far the player's picture is stretched, sideways and upwards. */
  private stretch: readonly [number, number] = [1, 1]
  /** Where each centipede on the ground has been, so that its body follows its head. */
  private trod = new Map<number, Spot[]>()
  private backdrop = ''
  /** How tall the far and near scenery is. What is empty above it isn't drawn. */
  private talls = { far: LAYER.h as number, near: LAYER.h as number }
  private floor = 0
  private meadow: Meadow | null = null
  /** How far the flowers have dried up. */
  private dry = 0
  /** How far the great wings are open, and whether they have to grow back. */
  private wings = 0
  private regrows = false
  /** The great wings themselves. */
  private spread!: Record<'mine' | 'his', ReturnType<typeof createWings>>
  /** Height of the camera above where it rests. */
  private lifted = 0
  private introAt = 0
  private grown = 0
  private lost = 0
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
    for (const [key, canvas] of Object.entries(drawArt(blade))) this.addArt(key, canvas, detailOf(key))
    drawDigits().forEach((canvas, i) => this.addArt(`digit${i}`, canvas, 2))
    this.addArt('sun', drawSun(blade), 1.5)

    this.look = playerLook(blade)
    this.mover = createMover(this.look)
    this.figure = this.textures.createCanvas('who-player', FRAME.w * 2, FRAME.h * 2)!
    this.stage = this.textures.createCanvas('who-boss', Math.ceil(FRAME.w * BOSS_FINE), Math.ceil(FRAME.h * BOSS_FINE))!
    this.echoes = [0, 1, 2, 3, 4].map((i) => this.textures.createCanvas(`echo${i}`, FRAME.w, FRAME.h)!)
    this.sky = this.add.image(0, 0, 'sun').setDepth(-1)
    this.sun = this.add.image(0, 0, 'sun').setDepth(0).setScale(1 / 1.5)
    this.far = this.add.tileSprite(0, 0, 100, LAYER.h, 'sun').setDepth(1).setOrigin(0.5, 1)
    this.near = this.add.tileSprite(0, 0, 100, LAYER.h, 'sun').setDepth(2).setOrigin(0.5, 1)
    this.ground = this.add.graphics().setDepth(3)
    this.props = this.add.tileSprite(0, 0, 100, PROPS.h, 'sun').setDepth(3.1).setOrigin(0.5, 1)
    this.gate = this.add.graphics().setDepth(4.4)
    this.addArt('gate-light', drawGateLight(palettes[blade].accent), 1)
    const lit = (depth: number) => this.add.image(0, 0, 'gate-light').setOrigin(0.5, GATE_LIGHT.floor / GATE_LIGHT.h).setDepth(depth).setVisible(false)
    this.light = lit(4.3)
    this.shine = lit(4.35).setBlendMode('ADD')
    this.flare = lit(13).setBlendMode('ADD')
    this.shelves = this.add.graphics().setDepth(4.5)
    this.below = this.add.graphics().setDepth(5.8)
    this.air = this.add.graphics().setDepth(3.6)
    this.above = this.add.graphics().setDepth(14.6)
    this.lines = this.add.graphics().setDepth(12)
    this.player = this.add.image(0, 0, 'who-player').setOrigin(FRAME.footX / FRAME.w, FRAME.footY / FRAME.h).setDepth(11)
    this.bolts = createBolts(this.add.graphics().setDepth(12.6))
    this.smears = createSmears(this.add.graphics().setDepth(12.9), this.add.graphics().setDepth(8.4))
    this.aura = this.add.graphics().setDepth(11.5)
    this.riftAura = this.add.graphics().setDepth(9.6)
    this.flash = this.add.rectangle(0, 0, 10, 10, 0xebe7df).setDepth(20).setAlpha(0)
    this.fx = createEffects(this, (key) => this.details.get(key) ?? 1)
    this.spread = { mine: createWings(this, this.fx), his: createWings(this, this.fx) }
    this.rift = createRift(this, this.fx, this.options.motion)
    this.garden = createGarden(this, this.fx, (key) => this.details.get(key) ?? 1)
    this.scale.on(Scale.Events.RESIZE, this.resize, this)
    this.play(this.options.run)
  }

  /** Starts the run's current level. */
  play(run: Run) {
    this.options.run = run
    this.world = this.options.coach?.open(run) ?? createWorld(run)
    const { plan } = this.world
    for (const map of [this.foeImages, this.shotImages, this.cloneImages]) {
      for (const image of map.values()) image.destroy()
      map.clear()
    }
    for (const images of this.zoneImages.values()) for (const image of images) image.destroy()
    this.zoneImages.clear()
    this.before.clear()
    this.timed.clear()
    this.bossBody = null
    this.smears.clear()
    this.bolts.clear()
    this.garden.clear()
    this.rift.clear()
    this.cutting = this.homed = false
    this.doom = null
    this.riftAura.clear()
    this.bossPosed = null
    this.regrows = false
    for (const wings of Object.values(this.spread)) wings.hide()
    this.foretold = false
    this.trod.clear()
    this.fx.clear()
    this.options.sound.linger({})
    this.drawing = null
    this.closing = false
    this.behind = 0
    this.told = null
    this.introAt = 0
    this.lifted = 0
    for (const image of this.gifts.values()) image.destroy()
    this.gifts.clear()
    this.felt.clear()
    this.drawShelves(plan)
    this.opened = this.entered = 0
    this.gate.clear()
    for (const image of [this.light, this.shine, this.flare]) image.setPosition(exitOf(plan), 0).setVisible(false)
    if (plan.kind === 'normal') drawGate(this.gate, exitOf(plan))
    // The size of the screen decides how finely they are drawn
    this.resize()
    this.prepareCast()
    const field = plan.kind === 'meadow' || plan.kind === 'special'
    const scene = field ? FIELD : plan.scene
    const wide = plan.wide * plan.stretches.length
    if (this.backdrop !== `${scene} ${plan.mood}` || wide > this.floor) this.setBackdrop(scene, plan.mood, wide)
    this.props.setVisible(!field)
    if (field || run.evo >= 2) this.inkArt()
    this.meadow?.destroy()
    this.meadow = null
    this.dry = this.wings = 0
    if (field) {
      if (!this.textures.exists('md-back')) for (const [key, canvas] of Object.entries(drawMeadow())) this.addArt(key, canvas, meadowDetail(key))
      this.meadow = createMeadow(this, wide, plan.kind === 'meadow')
    }
    this.cameraX = this.world.player.x
    this.resize()
    this.report()
  }

  /** What The Peerless One is drawn with. Thornswarm's last form shares his wings. */
  private inkArt() {
    if (this.textures.exists('px-wing')) return
    for (const [key, canvas] of Object.entries(drawPeerless())) this.addArt(key, canvas, peerlessDetail(key))
  }

  /** Draws everyone who can come on this level before the fight starts, so nobody's arrival causes a hitch. */
  private prepareCast() {
    const { plan } = this.world
    const detail = clamp(Math.ceil(this.zoom * 4) / 4, 1, 1.5)
    const cast = new Set<string>()
    const add = (id: FoeId) => {
      if (cast.has(id)) return
      cast.add(id)
      for (const { who } of kinds[id].moves) for (const other of who ?? []) add(other)
    }
    for (const { waves } of plan.stretches) for (const wave of waves) for (const { id } of wave) add(id)
    if (plan.boss) {
      for (const { seals, moves } of bosses[plan.boss].phases) {
        for (const { who } of seals) who.forEach(add)
        for (const { who } of moves) who?.forEach(add)
      }
    }
    // Drawn once, for as long as this blade is held
    if (this.world.run.blade === 'kumeyuri' && !this.textures.exists('who-copy')) this.addSheet('copy', drawSheet(this.look, copyStrips(this.look), 1.25))
    for (const id of cast) {
      const known = this.sheets.get(id)
      // The ones used last stay
      if (known) {
        this.sheets.delete(id)
        this.sheets.set(id, known)
      } else if (id in things) this.addSheet(id, drawThing(id as keyof typeof things, detail))
      else {
        const { look, manner } = foeLooks[id as keyof typeof foeLooks]
        const type = kinds[id as FoeId]
        this.addSheet(id, drawSheet(look, foeStrips(look, manner, type.moves, runs({ type })), detail))
      }
    }
    for (const id of [...this.sheets.keys()].filter((key) => key !== 'copy').slice(0, Math.max(0, this.sheets.size - Math.max(KEPT_SHEETS, cast.size) - (this.sheets.has('copy') ? 1 : 0)))) {
      this.sheets.delete(id)
      this.textures.remove(`who-${id}`)
    }
  }

  private addArt(key: string, canvas: HTMLCanvasElement, detail: number) {
    this.textures.addCanvas(key, canvas)
    this.details.set(key, 1 / detail)
  }

  private addSheet(key: string, sheet: Sheet) {
    const texture = this.textures.addCanvas(`who-${key}`, sheet.canvas)!
    sheet.frames.forEach(({ x, y, w, h, dx, dy }, i) => texture.add(i, 0, x, y, w, h)?.setTrim(Math.round(FRAME.w * sheet.detail), Math.round(FRAME.h * sheet.detail), dx, dy, w, h))
    this.sheets.set(key, sheet)
  }

  private setBackdrop(scene: number, mood: LevelPlan['mood'], wide: number) {
    const { sky, above, ground, line, far, near, props } = drawBackdrop(this.options.run.blade, scene, mood)
    this.cameras.main.setBackgroundColor(above)
    this.talls = { far: tallOf(far), near: tallOf(near) }
    const past = this.backdrop
    this.backdrop = `${scene} ${mood}`
    this.floor = wide
    const layers = { sky, far, near, props }
    for (const [key, canvas] of Object.entries(layers)) {
      const name = `${key} ${this.backdrop}`
      if (!this.textures.exists(name)) this.textures.addCanvas(name, canvas)
      this[key as keyof typeof layers].setTexture(name)
    }
    // Only where it is more than one color and not under the ground: filling the screen once less is a fifth of the work of a frame
    this.sky.setCrop(0, 115, 8, 98)
    // Each place is drawn again when it comes back, rather than kept
    if (past && past !== this.backdrop) for (const key of Object.keys(layers)) this.textures.remove(`${key} ${past}`)
    const { sun } = hours[mood]
    const field = scene === FIELD
    if (field && !this.textures.exists('moon')) this.addArt('moon', canvasOf(420, 420, drawMoon, 1.5), 1.5)
    this.sun.setTexture(field ? 'moon' : 'sun').setScale((field ? 1 : sun.size) / 1.5).setAlpha(sun.alpha).setTint(field ? fieldTones(mood).moon : sun.tint)
    const g = this.ground.clear()
    const [from, to] = [-1200, wide + 1200]
    g.fillStyle(toNumber(ground)).fillRect(from, 0, to - from, 700)
    // The garden has grass here instead
    if (field) return
    g.lineStyle(3, toNumber(line)).lineBetween(from, 0, to, 0)
    // Short strokes of ink on the floor
    g.lineStyle(1.5, toNumber(line), 0.4)
    for (let x = from; x < to; x += 97) {
      const y = 14 + ((x * 37) % 61 + 61) % 61
      g.lineBetween(x, y, x + 34 + (((x * 13) % 40) + 40) % 40, y)
    }
  }

  /** The ledges: a bright edge to land on, made of what the place is made of, and held up by posts or rock. */
  private drawShelves({ stretches, wide, scene }: LevelPlan) {
    const g = this.shelves.clear()
    const { top, side, held } = ledgeLook(scene)
    const [light, dark] = [toNumber(top), toNumber(side)]
    for (const [i, { ledges }] of stretches.entries())
      for (const ledge of [...ledges].sort((a, b) => b.y - a.y)) {
        const [x, y, half] = [i * wide + ledge.x, -ledge.y, ledge.w / 2]
        /** What a post comes down on. */
        const under = (at: number) => Math.max(0, ...ledges.filter((other) => other.y < ledge.y && Math.abs(i * wide + other.x - at) < other.w / 2).map((other) => other.y))
        if (held === 'posts') {
          for (const way of [-1, 1]) {
            const at = x + way * (half - 18)
            const foot = -under(at)
            g.fillStyle(0x0d0c10, 0.6).fillRect(at - 6, y, 12, foot - y)
            g.fillStyle(dark, 0.75).fillRect(at - 4, y, 8, foot - y)
            g.lineStyle(4, dark, 0.75).lineBetween(at, y + 38, at - way * 30, y + 10)
          }
        } else {
          g.fillStyle(0x0d0c10, 0.6).fillTriangle(x - half + 4, y + 6, x + half - 4, y + 6, x + half * 0.12, y + 62)
          g.fillStyle(dark, 0.8).fillTriangle(x - half + 12, y + 6, x + half - 12, y + 6, x + half * 0.1, y + 52)
        }
        g.fillStyle(0x0d0c10, 1).fillRoundedRect(x - half - 3, y - 3, ledge.w + 6, 21, 5)
        g.fillStyle(dark, 1).fillRoundedRect(x - half, y, ledge.w, 15, 4)
        g.fillStyle(light, 1).fillRoundedRect(x - half, y - 1, ledge.w, 6, 3)
        g.lineStyle(1.6, 0x0d0c10, 0.5)
        for (let at = -half + 26; at < half - 10; at += 34) g.lineBetween(x + at, y + 5, x + at - 3, y + 14)
      }
  }

  private resize() {
    const camera = this.cameras.main
    const { width, height } = this.scale
    camera.setSize(width, height)
    this.zoom = Math.max(height / VIEW_TALL, width / STAGE)
    camera.setZoom(this.zoom)
    const fine = clamp(Math.ceil(this.zoom * 4) / 4, 1, 2)
    if (fine === this.fine) return
    this.fine = fine
    this.figure.setSize(FRAME.w * fine, FRAME.h * fine)
    this.player.setTexture('who-player')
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
      for (const clone of w.clones) this.before.set(clone.key, { x: clone.x, y: clone.y })
      this.timed.set(0, { state: this.doing(w.player), t: w.player.t })
      for (const foe of w.foes) this.timed.set(foe.key, { state: `${foe.state}${foe.move}`, t: foe.t })
      const held = options.held()
      if (w.phase !== 'over' && w.phase !== 'won') options.onTick(held)
      if (options.coach) options.coach.step(w, held)
      else step(w, held)
      const last = this.timed.get(0)!
      if (last.state !== this.doing(w.player) || w.player.t < last.t) {
        this.round++
        if (w.player.state === 'up') this.turn++
      }
      this.announce()
      for (const event of w.events) this.show(event)
      if (w.phase === 'won' || w.phase === 'over') break
    }
    this.watchSpeed(delta)
    this.risen = w.player.flames > 0 ? Math.min(1, this.risen + dt * 2.5) : 0
    this.lines.clear()
    this.below.clear()
    this.above.clear()
    for (const wings of Object.values(this.spread)) wings.hide()
    this.introduce(dt)
    this.entered = entering(w) ? (w.phase === 'won' ? 1 : clamp((w.phaseT + this.between) / ENTERS, 0, 1)) : 0
    this.drawPlayer(dt)
    this.drawFoes(dt)
    this.drawTolls()
    this.drawShots()
    this.drawClones()
    this.drawZones(dt)
    this.drawGifts()
    this.follow(dt)
    // Everything behind the fighters turns to blank paper while the wings are out, his or the player's
    const his = this.peerless()
    const mine = w.player.state === 'sever' && w.player.t <= ECLOSION.lands
    const cuts = mine || (his !== undefined && his.state !== 'dead' && rifting(his) && (his.state === 'windup' || his.t === 0 || w.hold > 0))
    const waits = this.waiting()
    this.rift.update(dt, this.cameras.main.worldView, cuts ? 1 : 0, waits !== null, this.density)
    this.sheathe(waits)
    if (cuts !== this.cutting) {
      this.cutting = cuts
      this.report()
    }
    const doom = his && w.phase === 'fight' ? doomOf(his) : null
    if (doom === RIFT_OMEN && this.doom !== null && this.doom > RIFT_OMEN) {
      options.sound.playFile('shadow-omen')
      this.report()
    }
    this.doom = doom
    // Beaten before he could cut, so it isn't heard either
    if (this.foretold && (!his || his.state !== 'windup')) {
      this.foretold = false
      if (!his || his.state !== 'strike') {
        for (const file of Object.values(RIFT_FILES.his)) options.sound.silence(file)
        options.sound.endHush()
      }
    }
    guide(w, this.below, this.above, options.motion === 'none' ? 0.2 : this.clock, this.cameras.main.worldView)
    if (w.plan.kind === 'normal') {
      this.opened = gateOpen(w) ? (options.motion === 'none' ? 1 : Math.min(1, this.opened + dt * 2.2)) : 0
      const clock = options.motion === 'none' ? 0.2 : this.clock
      lightGate(this.below, this.above, exitOf(w.plan), this.opened, clock, toNumber(palettes[w.run.blade].accent))
      // It breathes, and swells as it takes the player in
      const swell = Math.sin(this.entered * Math.PI)
      const breath = Math.sin(clock * 2.1)
      this.light.setVisible(this.opened > 0).setAlpha(this.opened * (0.85 + 0.05 * breath + 0.1 * swell)).setScale(1 + 0.12 * swell)
      this.shine.setVisible(this.opened > 0).setAlpha(this.opened * (0.22 + 0.07 * breath)).setScale(0.92 + 0.04 * Math.sin(clock * 1.3))
      this.flare.setVisible(this.entered > 0).setAlpha(0.5 * swell).setScale(0.7 + 0.3 * swell)
    }
    this.air.clear()
    if (this.density > 0) drawWeather(this.air, w.plan.mood, w.plan.scene === 7 && !this.meadow, this.clock, this.cameras.main.worldView, this.density)
    this.fx.update(waits ? dt * 0.3 : dt)
    // They hang in the air with everything else while a blow lands
    this.smears.update(dt * (waits ? 0.3 : w.hold > 0 ? 0.15 : 1))
    this.bolts.update(dt * (waits || w.hold > 0 ? 0.15 : 1))
    options.sound.linger(lingeringIn(w))

    if (w.phase !== this.told) {
      const { phase } = w
      this.told = phase
      this.report()
      // Where a gate opens, that is the moment the level is won
      if (phase === (w.plan.kind === 'normal' ? 'open' : 'clear') && (w.plan.kind !== 'normal' || gateOpen(w))) options.sound.playFile('clear')
      if (phase === 'won') options.onWon()
      if (phase === 'over') {
        options.sound.playFile('defeat')
        options.onOver()
      }
    } else if ((this.hudAt += dt) > 0.08) this.report()
  }

  /** Asks for less when frames keep coming late. */
  private watchSpeed(delta: number) {
    // One long pause isn't a slow device
    const late = delta > 26
    this.slow = late ? this.slow + Math.min(delta, 100) : Math.max(0, this.slow - delta * 2)
    this.smooth = late ? Math.max(0, this.smooth - delta * 4) : this.smooth + delta
    if (this.smooth > EASES) {
      this.smooth = 0
      this.options.onEase()
    }
    if (this.slow < STRUGGLES) return
    // A moment to see whether it helped
    this.slow = -STRUGGLES
    this.smooth = 0
    this.options.onStruggle()
  }

  private report() {
    this.hudAt = 0
    const { world } = this
    const { run, stats, player, kit, foes, phase, combo, plan } = world
    const boss = foes.find((foe) => foe.boss) ?? foes.find((foe) => foe.type.name && alive(foe))
    const known = plan.boss && bosses[plan.boss]
    const left = (i: 0 | 1) => (!i && player.plumes.length > 0 ? 0 : i && player.stored > 0 && player.guard === 0 ? 0 : Math.min(1, player.cooldowns[i] / Math.max(1, kit.abilities[i].cooldown * stats.cooldown)))
    this.options.onHud({
      hp: Math.ceil(run.hp),
      maxHp: stats.maxHp,
      gauge: Math.floor(player.gauge),
      charge: player.state === 'charge' ? Math.round(full({ p: player, run }) * 20) / 20 : 0,
      poise: player.poise,
      poiseLeft: Math.ceil((player.poiseT / POISE.lasts) * 50) / 50,
      life: run.blade === 'magatsumi' ? { pool: run.pool, evo: run.evo, open: run.open, rests: run.sever / ECLOSION.rests } : null,
      cooldowns: [left(0), left(1)],
      score: run.score,
      level: run.level,
      combo,
      rank: rankOf(combo),
      times: timesOf(combo, card(world, 'encore')),
      comboLeft: clamp(world.comboT / comboLasts(world), 0, 1),
      grade: run.grade,
      learned: clamp(run.exp / needed(run.grade), 0, 1),
      grown: this.grown,
      lost: this.lost,
      boss: boss ? { name: boss.type.name ?? '', share: clamp(boss.hp / boss.maxHp, 0, 1), sealed: isSealed(world, boss), big: boss.boss, doom: boss.id === 'shadow' ? doomOf(boss) : null, takes: riftShare(boss) } : null,
      cutting: this.cutting,
      intro: phase === 'intro' && known ? { name: known.name, title: known.title, special: known.tier === 'special', shown: world.phaseT > (known.tier === 'special' ? 168 : 96) } : null,
      music: plan.boss === 'shadow' && boss && boss.phase > 0 ? `shadow-loop-${boss.phase + 1}` : plan.boss && !isBossLevel(run.level) ? 'boss-loop' : musicFor(run.level),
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

  private doing({ state, step: which }: Player) {
    // A drawn cut counts its way in `step`
    return state === 'draw' ? state : `${state}${which}`
  }
  /** Ticks at what they are doing, even at any frame rate. It stands still while a blow lands. */
  private since(key: number, state: string, t: number) {
    const last = this.timed.get(key)
    return last && last.state === state && last.t <= t && t - last.t < 4 ? last.t + (t - last.t) * this.between : t
  }

  /** How far up a charged attack points, in degrees: where it is going, or would go if it were let go now. */
  private aims(p: Player) {
    if (p.state === 'draw') return steepness(p.aimX, p.aimY)
    if (p.state !== 'charge') return 0
    const lock = lockOf(this.world)
    const aim = lock ? { x: lock.x - p.x, y: lock.y + tall(lock) / 2 - p.y - 46 } : aimOf(this.world)
    return steepness(aim.x, aim.y)
  }

  /** Draws the player as they stand right now. */
  private pose(p: Player, dt: number) {
    const { run, kit, phase, foes } = this.world
    if (run.blade === 'magatsumi' && this.look.ink !== run.evo) this.look = { ...this.look, ink: run.evo }
    const still = this.options.motion === 'none'
    const { pose, cloth } = this.mover(
      { p, run, kit, t: this.since(0, this.doing(p), p.t), turn: this.turn, round: this.round, clock: still ? 0 : this.clock, tense: phase === 'intro' || foes.some(alive), aims: this.aims(p) },
      this.world.hold > 0 ? dt * 0.15 : dt, !still,
    )
    this.posed = pose
    const { context } = this.figure
    context.clearRect(0, 0, this.figure.width, this.figure.height)
    context.save()
    context.scale(this.fine, this.fine)
    context.translate(FRAME.footX, FRAME.footY)
    drawFigure(context, this.look, pose, cloth)
    context.restore()
    this.figure.refresh()
  }

  /** Leaves a fading outline of someone where they are now: the player in the blade's color, or a boss. */
  private trail(x: number, y: number, face: number, alpha: number, { from = this.figure, color = palettes[this.world.run.blade].accent, size = 1 } = {}) {
    this.echo = (this.echo + 1) % this.echoes.length
    const echo = this.echoes[this.echo]!
    const { context } = echo
    context.save()
    context.globalCompositeOperation = 'copy'
    context.drawImage(from.canvas, 0, 0, FRAME.w, FRAME.h)
    context.globalCompositeOperation = 'source-in'
    context.fillStyle = color
    context.fillRect(0, 0, FRAME.w, FRAME.h)
    context.restore()
    echo.refresh()
    this.fx.add({ key: `echo${this.echo}`, x, y, life: 0.26, from: size, alpha, fade: 0, flip: face < 0, originX: face < 0 ? 1 - FRAME.footX / FRAME.w : FRAME.footX / FRAME.w, originY: FRAME.footY / FRAME.h, depth: from === this.figure ? 10 : 8.9 })
  }

  private drawPlayer(dt: number) {
    const { player: p } = this.world
    const { motion } = this.options
    const { x, y } = this.spot(0, p.x, p.y)
    const blink = p.safe > 0 && p.state !== 'dash' && p.state !== 'cast' && p.state !== 'draw' && p.state !== 'sever' && this.world.hold === 0 && Math.floor(this.clock * 14) % 2 === 0
    this.stood = { x, y }
    this.pose(p, dt)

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
    // Magatsumi's final form is gone in its own ink for the middle of a dash
    const drowned = p.state === 'dash' && this.world.run.evo === 3 && p.t > 1 && p.t < 10
    // Into the gate: smaller with every step away from the view, until only the light is left
    const away = motion === 'none' ? 0 : clamp((this.entered - 0.12) / 0.88, 0, 1)
    const size = (1 - 0.42 * away) / this.fine
    const seen = 1 - clamp((this.entered - 0.42) / 0.45, 0, 1)
    this.stretch = [wide * (1 - this.spring * 0.8), 1 + this.spring]
    this.player.setPosition(x, y - 16 * away).setScale(this.stretch[0] * size, this.stretch[1] * size).setAlpha((drowned ? 0.12 : p.mask > 0 ? 0.4 : blink && motion !== 'none' ? 0.55 : 1) * seen)
    const fast = p.state === 'dash' || (p.state === 'draw' && p.travel > 0) || p.state === 'plunge' || (p.state === 'slash' && p.step === 2 && p.t < 14) || (p.sprint !== 0 && p.state === 'free') || (p.state === 'slide' && p.t < 18)
    if (fast && !drowned && this.entered === 0 && motion !== 'none' && this.clock > this.echoAt) {
      this.echoAt = this.clock + 0.04
      this.trail(x, y, p.face, motion === 'full' ? 0.5 : 0.28)
    }
    this.shade(0, x, seen * (1 - 0.42 * away), floorAt(this.world, p.x, p.y))
    if (this.entered > 0) return this.hush()
    this.kickUp(p, x, y)

    this.drawRealms(p, x, y)
    if (p.state === 'block' && p.step === 1 && p.t <= parryLasts(this.world)) this.fx.add({ key: 'mark', x: x + p.face * 28, y: y - 62, life: 0, from: 0.7, fade: 1, rotate: this.clock * 6 })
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
    if (p.state === 'charge') this.drawCharge(p, x, y)
    else this.hush()
    this.drawAura(p, x, y)
    if (p.state === 'sever') this.drawEclosion(p, x, y)
    if (p.flames > 0) this.drawPhoenix(p, x, y)
    if (drowned) {
      // What is left of them on the way: one great drop, with smaller ones after it
      for (let i = 0; i < 4; i++) this.fx.add({ key: 'blot', x: x + p.face * (14 - i * 24), y: y - 46 + Math.sin(this.clock * 30 + i * 2) * 7, life: 0, from: 1.5 - i * 0.3, tall: 0.8, fade: 1, rotate: (p.face * Math.PI) / 2, depth: 13 })
      if (motion !== 'none') for (let i = 0; i < 2; i++) this.fx.add({ key: 'blot', x: x - p.face * Math.random() * 40, y: y - 20 - Math.random() * 56, life: 0.4, from: 0.3 + Math.random() * 0.35, to: 0.06, vx: -p.face * 60, vy: -30 - Math.random() * 60, fade: 0.5, depth: 12.2 })
    } else if (p.state === 'dash' && this.density > 0 && p.t % 3 === 1) this.fx.add({ key: 'dust', x: x - p.face * 20, y: y - 20, life: 0.35, from: 0.12, to: 0.4, alpha: 0.4, fade: 0, depth: 9 })
  }

  /** Black Eclosion: wings of ink come out of the back, run together into the sword, and leave it heavy with them for one cut. */
  private drawEclosion(p: Player, x: number, y: number) {
    const still = this.options.motion === 'none'
    const t = this.since(0, this.doing(p), p.t)
    const folding = clamp((t - ECLOSION.folds) / (ECLOSION.pressed - ECLOSION.folds), 0, 1)
    const out = clamp(t / ECLOSION.open, 0, 1)
    const open = out < 1 ? 1 - (1 - out) ** 2.4 : 1
    const at = this.onBlade(x, y)
    if (t < ECLOSION.pressed) this.spread.mine.draw({ x: x - p.face * 4, y: y - 84, open, size: 0.62 + 0.04 * out, alpha: 1, clock: still ? 0 : this.clock * 1.4, poured: at ? { k: folding, at } : undefined })
    if (!at) return
    // The cut takes all of it off the blade
    const heavy = folding * (1 - clamp((t - ECLOSION.cuts) / SHEDS, 0, 1))
    if (!still) this.shed(at, t - ECLOSION.cuts, p.face)
    if (t >= ECLOSION.pressed - 4 && t < ECLOSION.cuts) this.imbue(at, (t - ECLOSION.pressed + 4) / (ECLOSION.cuts - ECLOSION.pressed + 4))
    if (heavy > 0) this.coatSword(at, heavy, still ? 0 : this.clock, t >= ECLOSION.pressed && t < ECLOSION.cuts)
    if (still || folding === 0 || folding === 1) return
    // What the wings were made of streams into it
    for (let i = 0; i < 1 + Math.round(3 * this.density); i++) this.pour(at, x, y - 84, 230 * (1 - folding * 0.6))
  }

  /** A drop on its way from somewhere on the wings to the sword. */
  private pour(at: BladePoint, x: number, y: number, far: number) {
    const a = -Math.PI * Math.random()
    const to = at(0.15 + Math.random() * 0.85)
    const [fromX, fromY] = [x + Math.cos(a) * far * (0.4 + Math.random() * 0.6), y + Math.sin(a) * far * (0.3 + Math.random() * 0.7) + 40]
    const life = 0.16 + Math.random() * 0.08
    this.fx.add({ key: 'px-drop', x: fromX, y: fromY, life, from: 0.3 + Math.random() * 0.4, to: 0.2, wide: 2, tall: 0.7, vx: (to.x - fromX) / life, vy: (to.y - fromY) / life, rotate: Math.atan2(to.y - fromY, to.x - fromX), fade: 0.9, depth: 12.7 })
  }

  /** The cut shakes the butterfly off the blade: it goes up in ink and small butterflies, which drift off through the silence. `since` is the ticks since the cut. */
  private shed(at: BladePoint, since: number, face: number) {
    if (since < 0 || since > SHEDS) return
    // Most of it at once
    const some = 1 + Math.round((since < 2 ? 12 : 4) * this.density)
    for (let i = 0; i < some; i++) {
      const { x, y } = at(0.1 + Math.random() * 0.9)
      const a = -Math.PI / 2 + face * (Math.random() * 2.3 - 0.5)
      const far = 90 + Math.random() * 330
      if (i % 3 === 0) this.fx.add({ key: 'px-flit', x, y, life: 0.55 + Math.random() * 0.5, from: 0.3 + Math.random() * 0.45, to: 0.12, wide: 0.5 + Math.random() * 0.5, vx: Math.cos(a) * far, vy: Math.sin(a) * far, rotate: (Math.random() - 0.5) * 1.6, spin: (Math.random() - 0.5) * 3, fade: 0.5, depth: 12.8 })
      else this.fx.add({ key: 'px-drop', x, y, life: 0.3 + Math.random() * 0.4, from: 0.35 + Math.random() * 0.6, to: 0.05, vx: Math.cos(a) * far * 1.5, vy: Math.sin(a) * far * 1.5, gravity: 240, rotate: a, spin: 2, fade: 0.5, depth: 12.7 })
    }
  }

  /** The butterfly has gone into the blade, and shows itself there: small wings beat on it until it cuts. `k` runs from 0 to 1. */
  private imbue(at: BladePoint, k: number) {
    const still = this.options.motion === 'none'
    const { x, y, on } = at(0.6)
    const out = still ? 1 : 1 - (1 - clamp(k / 0.35, 0, 1)) ** 3
    this.fx.add({ key: 'px-flit', x, y, life: 0, from: 2.1 * out, wide: still ? 1 : 0.78 + 0.22 * Math.cos(this.clock * 24), rotate: Math.atan2(on[1], on[0]) + Math.PI / 2, fade: 1, depth: 9.4 })
    // A ring goes out as the last of it is in
    if (!still && k < 0.6) this.fx.add({ key: 'halo', x, y, life: 0, from: 0.25 + k * 1.9, alpha: 0.9 * (1 - k / 0.6), fade: 1, tint: 0xb096e6, depth: 12.4 })
  }

  /** A sword that has taken in more ink than it can hold: black, swollen, and with a pale edge that trembles just before the cut. */
  private coatSword(at: BladePoint, k: number, time: number, tense: boolean, g = this.aura) {
    const swell = (n: number) => 1 + 5.2 * k * Math.sin(Math.PI * clamp(n * 0.92 + 0.06, 0, 1)) ** 0.7 + Math.sin(n * 19 - time * 16) * 0.7 * k + Math.sin(n * 37 + time * 23) * 0.5 * k
    band(() => g, this.lined(at, (n) => swell(n) + 2.4 + (tense ? 1 + Math.sin(time * 60) * 0.8 : 0)), ({ w }) => w, 0xd9ccf8, 1)
    band(() => g, this.lined(at, swell), ({ w }) => w, 0x060508, 1)
    for (const side of [-1, 1]) {
      const joints: Joint[] = Array.from({ length: 12 }, (_, i) => {
        const n = i / 11
        return { ...at(0.12 + n * 0.8, side * (1.4 + Math.sin(n * 11 - time * 18) * 1.3)), w: Math.sin(Math.PI * n) * 0.9 * k, lit: 0 }
      })
      band(() => g, joints, ({ w }) => w, side > 0 ? 0x3f3060 : 0xffffff, 1)
    }
  }

  /** The ticks since a cut that hasn't taken effect yet, and who made it. Null while there is none. */
  private waiting(): { since: number; foe: Foe | null } | null {
    const { player: p, phase } = this.world
    if (phase !== 'fight') return null
    if (p.state === 'sever' && p.t >= ECLOSION.cuts && p.t < ECLOSION.lands) return { since: this.since(0, this.doing(p), p.t) - ECLOSION.cuts, foe: null }
    const foe = this.peerless()
    if (!foe || !sheathing(foe) || p.state === 'dead') return null
    return { since: foe.state === 'windup' ? this.since(foe.key, `${foe.state}${foe.move}`, foe.t) - RIFT_WINDS : SHEATHING.lands, foe }
  }

  /** As the guard meets the scabbard, a glint there, and a light along the line of the cut. */
  private sheathe(waits: ReturnType<TrialScene['waiting']>) {
    const homed = waits !== null && waits.since >= SHEATHING.home
    if (homed && !this.homed) {
      this.rift.gleam()
      const { foe } = waits
      const pose = foe ? this.bossPosed : this.posed
      if (pose) {
        const { hand } = edgeOf(foe ? foeLooks.armed.look : this.look, pose)
        const at = foe ? this.spot(foe.key, foe.x, foe.y) : this.stood
        const [size, face] = foe ? [foe.type.size, foe.face] : [1, this.world.player.face]
        const [x, y] = [at.x + hand[0] * size * face, at.y + hand[1] * size]
        // Slowed down with everything else, so it is gone as the cut lands
        for (const [turn, from] of [[0.2, 1.5], [0.98, 0.8]] as const) this.fx.add({ key: 'mark', x, y, life: 0.05, from, to: 0.2, rotate: turn, fade: 0.4, depth: 13.5 })
      }
    }
    this.homed = homed
  }

  /** What the cut did shows at last: the screen parts, and ink bursts out of everyone it went through. */
  private severed(mine: boolean) {
    this.rift.cut()
    this.jolt(this.options.motion === 'full' ? 28 : 8)
    if (this.options.motion === 'full') this.flash.setAlpha(0.2)
    const { foes, player } = this.world
    const cut = mine ? foes.filter((foe) => foe.state !== 'arrive').map((foe) => ({ x: foe.x, y: -foe.y - tall(foe) / 2, size: foe.type.size })) : [{ x: player.x, y: -player.y - 46, size: 1 }]
    for (const { x, y, size } of cut) {
      for (const [tint, tall] of [[0x08080b, 1.5], [0xffffff, 0.6]] as const) this.fx.add({ key: 'streak', x, y, life: 0.28, from: 1.2 * size, to: 1.9 * size, wide: 2.6, tall, rotate: -0.115, tint, fade: 0.4, depth: 13.2 })
      for (let i = 0; i < Math.round(6 + 8 * this.density); i++) {
        const [way, far] = [i % 2 ? 1 : -1, 160 + Math.random() * 380]
        const a = -0.115 + (Math.random() - 0.5) * 0.7
        this.fx.add({ key: 'px-drop', x, y: y + (Math.random() - 0.5) * 20, life: 0.45 + Math.random() * 0.4, from: 0.5 + Math.random() * 0.6 * size, to: 0.08, vx: Math.cos(a) * far * way, vy: Math.sin(a) * far * way - 90, gravity: 560, rotate: a, fade: 0.55, depth: 12.9 })
      }
    }
  }

  /** The cut itself: nothing but its line, struck across a picture that still holds. */
  private slashed(files: (typeof RIFT_FILES)['mine' | 'his']) {
    this.rift.mark()
    this.jolt(16)
    if (this.options.motion === 'full') {
      this.punch = Math.max(this.punch, 0.09)
      this.flash.setAlpha(0.3)
    }
    // Timed from here, so that they keep to what is seen
    this.options.sound.playAlone(files.sheath, 1, SHEATHING.home * TICK)
    this.options.sound.playAlone(files.after, 1, SHEATHING.lands * TICK)
  }

  /** Strength gathering in the sheathed sword: the air is drawn in, the ground answers, and once it is full, it shows. */
  private drawCharge(p: Player, x: number, y: number) {
    const { accent, second } = palettes[this.world.run.blade]
    const [main, other] = [toNumber(accent), toNumber(second)]
    const k = full({ p, run: this.world.run })
    const still = this.options.motion === 'none'
    // A hit took part of it
    if (p.charge < this.gathered) this.gather()
    this.gathered = p.charge
    // The hilt meets the scabbard
    const housed = k >= housedAt[chargeOf(this.world.run.blade, slashLevel(this.world.run.grade), this.world.run.evo).style]
    if (housed && !this.housed && k < 1) this.options.sound.playFile('charge-home')
    this.housed = housed
    // How full it is, under the feet
    const [wide, low] = [58, y + 9]
    this.above.fillStyle(0x08080b, 0.75).fillRect(x - wide / 2 - 1.5, low - 1.5, wide + 3, 6)
    this.above.fillStyle(k === 1 ? 0xfbf6ec : main, 1).fillRect(x - wide / 2, low, wide * k, 3)
    if (p.charge < LEAST) return
    // Whoever it will go for, or the way it is aimed
    const lock = lockOf(this.world)
    const aim = aimOf(this.world)
    if (!lock && aim.y) {
      const [ax, ay] = [aim.x, -aim.y]
      const [cx, cy] = [x + ax * (74 + k * 12), y - 46 + ay * (74 + k * 12)]
      for (const [color, extra] of [[0x08080b, 3], [k === 1 ? 0xfbf6ec : main, 0]] as const)
        this.above.fillStyle(color, 1).fillTriangle(cx + ax * (13 + extra * 1.6), cy + ay * (13 + extra * 1.6), cx - ay * (8 + extra) - ax * extra, cy + ax * (8 + extra) - ay * extra, cx + ay * (8 + extra) - ax * extra, cy - ax * (8 + extra) - ay * extra)
    }
    if (lock) {
      const at = this.spot(lock.key, lock.x, lock.y)
      const [cy, r] = [at.y - tall(lock) / 2, 44 - k * 10]
      // Four points around them, closing in as it fills
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4 + (still ? 0 : this.clock * 1.4)
        for (const [color, extra] of [[0x08080b, 3], [k === 1 ? 0xfbf6ec : main, 0]] as const) {
          const point = (far: number, turn: number) => [at.x + Math.cos(a + turn) * far, cy + Math.sin(a + turn) * far] as const
          this.above.fillStyle(color, 1).fillTriangle(...point(r - extra * 1.6, 0), ...point(r + 15 + extra, 0.16 + extra * 0.02), ...point(r + 15 + extra, -0.16 - extra * 0.02))
        }
      }
    }
    const pulse = still ? 0 : Math.sin(this.clock * (k === 1 ? 22 : 9)) * 0.04
    this.fx.add({ key: 'halo', x, y: y + 2, life: 0, from: 0.2 + k * 0.34 + pulse, tall: 0.24, alpha: 0.3 + k * 0.5, fade: 1, tint: main, depth: 5.5 })
    if (k === 1) this.fx.add({ key: 'mark', x: x + p.face * 20, y: y - 46, life: 0, from: 0.42 + pulse * 2, fade: 1, rotate: still ? 0 : this.clock * 3, depth: 12.6 })
    if (still || this.clock < this.gatherAt) return
    this.gatherAt = this.clock + 0.075 - k * 0.04
    const a = Math.random() * Math.PI * 2
    const far = 60 + Math.random() * 60
    const life = 0.32
    this.fx.add({ key: Math.random() < 0.4 ? 'mark' : 'streak', x: x + Math.cos(a) * far, y: y - 44 + Math.sin(a) * far * 0.8, life, from: 0.34 + k * 0.4, to: 0.1, vx: (-Math.cos(a) * far * 0.9) / life, vy: (-Math.sin(a) * far * 0.72) / life, rotate: a, tint: Math.random() < 0.5 ? main : other, fade: 0.7, depth: 12 })
    if (k > 0.5 && this.density > 0 && Math.random() < 0.35) this.fx.add({ key: 'rock', x: x + (Math.random() - 0.5) * 90, y: y - 2, life: 0.55, from: 0.1, to: 0.05, vy: -60 - 60 * k, spin: 4, fade: 0.4, depth: 9 })
  }

  /** The sound of gathering, which is at its height just as the charge is full. */
  private gather() {
    const { player: p, run } = this.world
    const left = ((chargeOf(run.blade, slashLevel(run.grade), run.evo).ticks - p.charge) * TICK) / (gathersBy(this.world) * (this.options.coach?.gathers() ?? 1))
    this.hush()
    this.gathered = p.charge
    this.gathers = left > 1.6 ? 'charge-gather' : left > 0.75 ? 'charge-gather-quick' : 'charge-gather-snap'
    this.options.sound.playFile(this.gathers, 1, left)
  }
  /** The sound of gathering stops with it. */
  private hush() {
    if (!this.gathers) return
    this.options.sound.silence(this.gathers)
    this.gathers = ''
  }

  /** Which of the flurry's two sounds was last. */
  private bites = false
  /** The flurry's latest cut, and whether it is still going on: its hits land too fast to be shown one by one. */
  private cuts = 0
  private stabs() {
    return this.world.player.state === 'draw' && this.world.run.blade === 'koyoi'
  }
  private rushing() {
    return this.stabs() && this.cuts < FLURRY.cuts - 1
  }
  /** When the next drop of ink leaves the shadow, and the blade. */
  private seeps = 0
  private drips = 0
  /** What an imbued sword gives off, and when the next piece of it comes loose. */
  private aura!: GameObjects.Graphics
  private sheddings = 0

  /** The cut that lets it all go: one trail of the blade, which goes along with the player, and a thin line along the way they take. */
  private drawnCut({ style, x, y, face, force, far: goes, aimX, aimY }: Extract<GameEvent, { type: 'draw' }>) {
    const { fx, round } = this
    const { motion, sound } = this.options
    const { blade, evo } = this.world.run
    const { player } = this.world
    const [main, second] = [toNumber(palettes[blade].accent), toNumber(palettes[blade].second)]
    // The ground is as far as it gets
    const far = aimY < 0 ? Math.min(goes, y / -aimY) : goes
    const up = -y - 48
    const flash = style === 'flash'
    const flurry = style === 'flurry'
    const waits = DRAW.off * TICK
    /** Which way it goes, in screen directions, and mirrored as the trails are. */
    const turn = Math.atan2(-aimY, aimX)
    const tilt = Math.atan2(-aimY, aimX * face)
    this.hush()
    sound.playFile(flash ? 'charge-flash' : 'charge-draw', 0.65 + force * 0.35, waits)
    // One straight line through everyone on the way, thin and long
    const lasts = flash ? 0.32 : 0.24 + force * 0.1
    // Magatsumi's final form is an arrow when it goes slantwise, and the line runs through it
    const through = evo === 3 && Math.abs(aimY) > 0.1 ? -42 : 4
    if (!flurry) for (const [i, thin] of (flash ? [0.5, 0.2] : [0.3]).entries()) fx.add({ key: 'streak', x: x + (aimX * far) / 2, y: up - (aimY * far) / 2 + through, life: lasts + i * 0.12, delay: waits + 0.02, from: 1, wide: (far + 90) / 72, tall: thin * (1 + force), rotate: turn, fade: 0.35, tint: i ? undefined : main, depth: 12.85 })
    // Magatsumi's final form only cuts once it looks back
    if (!flurry && evo < 3) {
      const [from, to] = [1.2, DRAW.off + 0.2]
      const plain = turned(bow(100 + force * 38, 66 + force * 16, !flash), tilt)
      // The ground cuts it off
      const clear = flash && aimY < 0 ? y + aimY * far > 40 : y > 4
      const edges = clear || aimY > 0.1 ? plain : plain.map((edge) => ({ ...edge, y: Math.min(edge.y, -5), inY: Math.min(edge.inY, -14) }))
      this.smears.add({ edges, sweep: (to - from) * TICK, linger: 0.24 + force * 0.12, face, at: () => (this.round === round || player.state === 'draw' ? this.stood : null), shown: () => (player.state === 'draw' ? (this.since(0, 'draw', player.t) - from) * TICK : null), deep: 0.98, ...this.dressed() })
    }
    if (this.density > 0 && y < 4) for (let i = 0; i < 3; i++) fx.add({ key: 'dust', x: x - face * (10 + i * 16), y: -y - 6, life: 0.45, delay: waits, from: 0.12, to: 0.4 + force * 0.2, tall: 0.6, alpha: 0.55, vx: -face * (120 + i * 50), fade: 0, depth: 9 })
    // The air breaks, once where it began and again where it ends
    if (flash) {
      fx.add({ key: 'halo', x, y: up, life: 0.3, delay: waits, from: 0.12, to: 0.4 + force * 0.4, wide: 0.3, rotate: turn, tint: main, fade: 0.2, depth: 12 })
      if (motion !== 'none') for (let i = 0; i < 5; i++) this.trail(x + aimX * far * (i / 5), -y - aimY * far * (i / 5), face, 0.55 - i * 0.06)
      if (motion === 'full' && force === 1) this.flash.setAlpha(0.18)
      this.punch = Math.max(this.punch, 0.02 + force * 0.03)
    }
    const { key, size, life, gravity, spin, tinted } = sheds[blade]
    const count = Math.round((5 + force * 9) * this.density)
    // Spread to both sides of its way, whichever way that is
    const aside = (i: number) => (((i * 37) % 11) - 5) * 7
    for (let i = 0; i < count; i++) {
      const k = (i + 0.5) / count
      fx.add({ key, x: x + aimX * far * k + aimY * aside(i), y: up - aimY * far * k + aimX * aside(i), delay: waits + (flash ? 0.05 : (i / count) * (flurry ? 0.5 : 0.3)), life: life * (0.8 + (i % 4) * 0.2), from: size * (0.7 + (i % 3) * 0.3), to: size * 0.2, vx: aimX * (90 + ((i * 53) % 90)), vy: -aimY * 90 - 70 + ((i * 29) % 90), gravity, rotate: i * 2.1, spin: spin * (i % 2 ? 1 : -1), tint: tinted ? (i % 2 ? main : second) : undefined, fade: 0.35, depth: 12.8 })
    }
    this.jolt(6 + force * (flash ? 14 : flurry ? 3 : 8))
  }

  /** One thrust of the flurry: a stroke along the blade, out to its point and past it. */
  private flurried({ n, x, y, face, reach, aimX, aimY }: Extract<GameEvent, { type: 'cut' }>) {
    const { fx, round } = this
    const { player, run: { blade } } = this.world
    const main = toNumber(palettes[blade].accent)
    const last = n === FLURRY.cuts - 1
    const strong = last || n === 0
    this.cuts = n
    const pose = thrusting(n, steepness(aimX, aimY), y > 0.1)
    const lasts = 2 * TICK
    // How far it goes on from the hand
    const long = reach * (last ? 0.98 : n ? 0.74 : 0.86)
    this.smears.add({ edges: spike(this.look, pose, long, last ? 17 : strong ? 14 : 10), sweep: lasts, linger: last ? 0.24 : 0.11, face, at: () => (this.round === round ? this.stood : null), shown: () => (this.round === round && player.state === 'draw' ? Math.min(lasts, Math.max(0.4, flurryAt(player, this.since(0, 'draw', player.t)) - stabs(n) + 0.6) * TICK) : null), deep: 1, ...this.dressed() })
    const { hand, tip } = edgeOf(this.look, pose)
    const turn = Math.atan2(tip[1] - hand[1], (tip[0] - hand[0]) * face)
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)]
    const out = (far: number) => ({ x: x + hand[0] * face + cos * far, y: -y + hand[1] + sin * far })
    // The air opens in front of the point
    if (strong && this.density > 0) fx.add({ key: 'halo', ...out(long - 14), life: last ? 0.28 : 0.2, from: 0.08, to: last ? 0.5 : 0.32, wide: 0.32, rotate: turn, tint: main, fade: 0.2, depth: 12.8 })
    if (last) {
      fx.add({ key: 'streak', ...out(long * 1.05), life: 0.24, from: 1, wide: 2.1, tall: 0.45, rotate: turn, vx: cos * 200, vy: sin * 200, fade: 0.2, tint: main, depth: 12.85 })
      if (this.options.motion !== 'none') this.punch = Math.max(this.punch, 0.03)
    }
    this.jolt(last ? 10 : 2)
    this.options.sound.playFile(last ? 'slash-3' : n % 2 ? 'slash-2' : 'slash-1', last ? 0.9 : 0.4)
  }

  /** Its final form dives into its own ink to dash: a pool breaks open where it was, and one long stroke of the brush runs ahead with it. */
  private inked(x: number, y: number) {
    const { player } = this.world
    const { face } = player
    const [from, long] = [player.x, 235]
    const edges = Array.from({ length: 44 }, (_, i) => {
      const k = i / 43
      const mid = -44 + Math.sin(k * 5.2) * 8
      const half = 4 + 20 * Math.sin(Math.PI * k ** 0.8)
      return { x: -26 + k * long, y: mid - half, inX: -26 + k * long, inY: mid + half, near: true, k }
    })
    const lasts = 12 * TICK
    this.smears.add({ edges, sweep: lasts, linger: 0.24, face, at: () => ({ x, y: -y }), shown: () => (player.state === 'dash' ? (Math.abs(player.x - from) / long) * lasts : null), deep: 1, made: 'brush', ...STROKES[3]! })
    for (let i = 0; i < 9 + 7 * this.density; i++) {
      const a = (i / 16) * Math.PI * 2
      this.fx.add({ key: 'blot', x: x + Math.cos(a) * 12, y: -y - 46 + Math.sin(a) * 24, life: 0.35 + (i % 4) * 0.08, from: 0.75 - (i % 3) * 0.16, to: 0.1, vx: Math.cos(a) * 150 - face * 60, vy: Math.sin(a) * 130 - 30, gravity: 320, fade: 0.5, depth: i % 2 ? 12.2 : 9.3 })
    }
  }

  /** Magatsumi's final form looks back, and everything it passed is cut once more: two long crescents that cross, and flowers where it was. */
  private drawnAgain(x: number, y: number, face: number, force: number, went: number, rose: number) {
    const { fx } = this
    const [main, second] = [toNumber(palettes.magatsumi.accent), toNumber(palettes.magatsumi.second)]
    const half = Math.hypot(went, rose) / 2 + 74
    const middle = { x: x + went / 2, y: -y - rose / 2 }
    // Along the way the first one went
    const tilt = Math.abs(rose) < 4 ? 0 : Math.atan2(-rose, went)
    for (const way of [1, -1]) {
      const edges = Array.from({ length: 60 }, (_, i) => {
        const k = i / 59
        const along = (k - 0.5) * 2 * way
        // Bowed one way, and falling or rising from end to end
        const bow = (1 - along * along) * (46 + force * 30) * way
        const at = -66 + along * 46 * way
        return { x: along * half, y: at - bow, inX: along * half * 0.9, inY: at - bow * 0.32, near: true, k }
      })
      this.smears.add({ edges: tilt ? turned(edges, tilt) : edges, sweep: 0.09, linger: 0.3 + force * 0.1, face, at: () => middle, shown: () => null, deep: 0.8, ...this.dressed() })
    }
    const count = Math.round((5 + force * 7) * this.density)
    for (let i = 0; i < count; i++) {
      const k = ((i + 0.5) / count - 0.5) * 2 * half
      fx.add({ key: i % 3 ? 'petal' : 'mote', x: middle.x + k * Math.cos(tilt), y: middle.y + k * Math.sin(tilt) - 40 - ((i * 37) % 60), life: 0.7 + (i % 3) * 0.12, delay: 0.05 + (i / count) * 0.08, from: 0.75, to: 0.2, vx: ((i * 29) % 80) - 40, vy: -90 - ((i * 41) % 70), gravity: 260, spin: i % 2 ? 5 : -5, rotate: i, tint: i % 2 ? main : second, fade: 0.4, depth: 12.9 })
    }
    this.punch = Math.max(this.punch, 0.02 + force * 0.02)
    this.jolt(5 + force * 7)
  }

  /** Suzaku: the phoenix shows itself for a moment as it is called. From then on there are only small wings of flame on the player's
      back, and a thin line along the ground as far as the fire reaches, so the fight stays in view. */
  private drawPhoenix(p: Player, x: number, y: number) {
    const beat = this.options.motion === 'none' ? 0 : Math.sin(this.clock * 5.2)
    const black = varied(this.world, 'tobimune', 2)
    const reach = black ? 220 : realm(this.world, 'tobimune', 2) ? 200 : 130
    // Fades out as it ends, so nobody is caught out
    const left = Math.min(1, p.flames / 40)
    const [wing, tint] = black ? (['wingBlack', 0xf2703a] as const) : (['wing', 0xf0792b] as const)
    const wings = (size: number, up: number, alpha: number) => {
      for (const way of [-1, 1])
        this.fx.add({ key: wing, x: x + way * 3 * size, y: up, life: 0, from: size, tall: 1 + beat * 0.14, alpha, fade: 1, rotate: way * (0.04 + beat * -0.16), flip: way < 0, originX: way < 0 ? 1 - 14 / 190 : 14 / 190, originY: 160 / 220, depth: 9.4 })
    }
    if (this.risen < 1) {
      const size = 0.3 + 0.2 * this.risen
      const up = y - 74 * size - 16 - 20 * this.risen
      this.fx.add({ key: black ? 'phoenixBlack' : 'phoenix', x, y: up, life: 0, from: size, alpha: 0.6 * (1 - this.risen), fade: 1, flip: p.face < 0, depth: 9.5 })
    }
    wings(0.34, y - 50, 0.55 * left * this.risen)
    this.fx.add({ key: 'ring', x, y: y - 1, life: 0, from: reach / 118, tall: 0.09, alpha: 0.35 * left * this.risen, fade: 1, tint, depth: 5.5 })
    if (Math.random() < 0.14 * this.density) this.fx.add({ ...this.flame(black), x: x + (Math.random() - 0.5) * 2 * reach, y: y - 6, life: 0.5, from: 0.2, to: 0.06, vy: -50, alpha: 0.8, depth: 9.3 })
  }

  /** Magatsumi's final form floats over a wide shadow, and ink rises out of it in drops. */
  private drawFinal(p: Player, x: number, y: number) {
    const still = this.options.motion === 'none'
    const breath = still ? 0 : Math.sin(this.clock * 1.9)
    const floor = -floorAt(this.world, p.x, p.y)
    // Smaller the higher they are above it
    const near = clamp(1 - (floor - y) / 420, 0.35, 1)
    for (const [i, size] of [1.12, 0.8, 0.5].entries())
      this.fx.add({ key: 'gloom', x: x - p.vx * i * 1.5, y: floor + 3, life: 0, from: size * near * (1 + breath * 0.035 * (i % 2 ? -1 : 1)), tall: 0.2, alpha: 0.5 + i * 0.2, fade: 1, flip: i === 1, depth: 5.6 + i * 0.01 })
    if (still || this.clock < this.seeps) return
    this.seeps = this.clock + 0.05 / (0.35 + this.density * 0.65)
    const off = (Math.random() + Math.random() - 1) * 116 * near
    const size = 0.22 + Math.random() * 0.42
    this.fx.add({ key: 'blot', x: x + off, y: floor - 1, life: 0.8 + Math.random() * 0.7, from: size, to: size * 0.2, tall: 1.25, vx: -off * 0.25, vy: -46 - Math.random() * 78, gravity: -20, spin: (Math.random() - 0.5) * 2, fade: 0.45, depth: Math.random() < 0.35 ? 12.2 : 9.3 })
  }

  /** Magatsumi's blade gets darker with every evolution, and more and more ink drips off it. */
  private drip(p: Player, x: number, y: number) {
    const { evo } = this.world.run
    if (evo === 0 || this.options.motion === 'none' || this.clock < this.drips || p.state === 'dead') return
    this.drips = this.clock + [0, 0.34, 0.2, 0.11][evo]! / (0.4 + this.density * 0.6)
    const at = this.onBlade(x, y)
    if (!at) return
    const from = at(0.3 + Math.random() * 0.7)
    this.fx.add({ key: 'blot', x: from.x, y: from.y, life: 0.5, from: 0.16 + evo * 0.035, to: 0.07, wide: 0.75, tall: 1.4, vx: p.vx * 12, gravity: 760, fade: 0.7, depth: 12.1 })
  }

  /** What the blade is imbued with: the colors its trails take on, what runs along them, and what comes off the sword. */
  private imbued(): { coat?: Partial<Pick<Smear, 'color' | 'core' | 'made' | 'rim' | 'third' | 'fire'>>; veins: Vein[]; ink?: readonly [number, number, number]; sheds?: { key: string; size: number; tints?: readonly number[] } } {
    const { player: p, run: { blade } } = this.world
    if (blade === 'kuregumo' && p.imbue > 0)
      return varied(this.world, 'kuregumo', 0)
        ? { coat: { color: 0x2a2140, core: 0xcdb8ff }, veins: [{ kind: 'bolt', color: DARK.body, core: DARK.core, rim: DARK.rim }] }
        : { veins: [{ kind: 'bolt', color: BLUE.body, core: BLUE.core, rim: BLUE.rim }, { kind: 'bolt', color: 0x8fd0fb, core: BLUE.core, rim: BLUE.rim }] }
    if (blade === 'tobimune' && p.flames > 0) return { coat: { fire: varied(this.world, 'tobimune', 2) ? BLACK_FIRE : FIRE }, veins: [] }
    // Wet ink all over the sword, and trails of it: three colors side by side, or only black
    if (blade === 'enten' && p.cloak > 0) return { coat: { made: 'brush', color: INKS[0], core: INKS[1], rim: INKS[2], third: INKS[2] }, veins: [], ink: INKS }
    if (blade === 'enten' && p.imbue > 0) return { coat: { made: 'brush', color: INKS[0], core: 0x8b8792, rim: 0xc9c4bd }, veins: [], ink: [INKS[0], 0x3a3740, 0x8b8792] }
    // One pair of colors, also when both of its awakenings run at once: black with a golden edge
    if (blade === 'koyoi' && p.imbue > 0) {
      const both = united(this.world)
      return { coat: { color: 0x2c1f3a, core: both ? 0xf0c93e : 0xb79cd6 }, veins: [], sheds: { key: 'petal', size: 0.75, tints: both ? [BLACK, 0xf0c93e] : [BLACK] } }
    }
    if (blade === 'koyoi' && breathing(this.world)) return { coat: { color: 0xe0a52c, core: 0xfff3c4 }, veins: [], sheds: { key: 'petal', size: 0.7, tints: [0xf0c93e, 0xffe9a8] } }
    if (blade === 'kumeyuri' && (p.imbue > 0 || p.venom > 0)) return { veins: [{ kind: 'ink', color: p.venom > 0 ? 0xb58cff : 0xf6b65a, core: 0x3a1d0a }], ink: p.venom > 0 ? [0xb58cff, 0xe9dcff, 0x2a1240] : [0xf6b65a, 0xfff0c8, 0x3a1d0a] }
    return { veins: [] }
  }

  /** The colors of the player's trails. Magatsumi's are brush strokes that end up pure black, with a pale rim so they stand out. */
  private stroke(): Pick<Smear, 'color' | 'core' | 'made' | 'rim'> {
    const { blade, evo } = this.world.run
    if (blade !== 'magatsumi') return { color: toNumber(palettes[blade].accent), core: 0xfbf6ec }
    return { made: 'brush', ...STROKES[evo]! }
  }

  /** How every trail of the player's blade looks right now, plain or charged: one set of colors, with whatever it is imbued with. */
  private dressed(): Pick<Smear, 'color' | 'core' | 'made' | 'rim' | 'third' | 'fire' | 'veins'> {
    const { coat, veins } = this.imbued()
    return { ...this.stroke(), ...coat, veins }
  }

  /** What the sword itself gives off for as long as it is imbued. */
  private drawAura(p: Player, x: number, y: number) {
    const g = this.aura.clear()
    if (p.state === 'sever' || p.state === 'dead' || p.state === 'charge' && this.housed || this.entered > 0) return
    // Enten's goldfish swims along for as long as the next slashes carry its ink, imbued or not
    if (p.wake > 0) {
      const blade = this.onBlade(x, y)
      if (blade) this.swim(blade, this.options.motion === 'none' ? 0 : this.clock)
    }
    const { coat, veins, ink, sheds: own } = this.imbued()
    const fire = coat?.fire
    if (!veins.length && !own && !fire && !ink) return
    // Blinks when it is about to run out
    const { blade } = this.world.run
    const left = blade === 'tobimune' ? p.flames : p.imbue > 0 ? p.imbue : blade === 'enten' ? p.cloak : blade === 'koyoi' ? p.pollen : p.venom
    if (left < 70 && Math.floor(this.clock * 10) % 2) return
    const still = this.options.motion === 'none'
    const time = still ? 0 : this.clock
    const at = this.onBlade(x, y)
    if (!at) return
    if (ink) this.inkSword(g, at, ink, time, blade === 'enten')
    if (blade === 'enten' && p.imbue > 0 && p.wake === 0) this.swim(at, time)
    if (fire) this.burnSword(g, at, fire, time)
    // Petals come off a sword that has taken on their colors
    if (own && coat) {
      band(() => g, this.lined(at, () => 2), ({ w }) => w, 0x08080b, 1)
      band(() => g, this.lined(at, () => 1.1), ({ w }) => w, coat.core!, 1)
      band(() => g, this.lined(at, () => 0), ({ w }) => w, coat.color!, 1)
      this.wind(g, at, [0x08080b, 0x08080b], [coat.core!, own.tints!.at(-1)!], time)
      this.leaf(at, own.tints!, time)
    }
    for (const [n, { kind, color, core, rim = 0x08080b }] of veins.entries()) {
      if (kind !== 'bolt') continue
      // Thin sparks that jump over parts of the blade, another way every few frames, and now and then one that leaps off it
      const beat = Math.floor(time * 15) + n * 31
      const thick = color === DARK.body ? 2 : 1.5
      const from = 0.1 + dice(beat, 1) * 0.4
      const to = Math.min(1.08, from + 0.35 + dice(beat, 2) * 0.4)
      const lines = [course((k, off) => at(from + (to - from) * k, off), beat, 3, 7, thick)]
      if (dice(beat, 4) > 0.55) {
        const [foot, way] = [at(from + (to - from) * dice(beat, 5)), dice(beat, 6) > 0.5 ? 1 : -1]
        lines.push(course((k, off) => ({ x: foot.x - foot.on[1] * way * k * 17 + foot.on[0] * (k * 9 + off), y: foot.y + foot.on[0] * way * k * 17 + foot.on[1] * (k * 9 + off) }), beat + 9, 1, 5, thick * 0.7))
      }
      spark(() => g, lines, { rim, body: color, core }, 0.8)
    }
    if (still || this.clock < this.sheddings) return
    this.sheddings = this.clock + (own ? 0.07 : fire ? 0.04 : ink ? 0.09 : 0.12) / (0.4 + this.density * 0.6)
    const from = at(0.2 + Math.random() * 0.8)
    const vein = veins[Math.floor(Math.random() * veins.length)]
    if (own) this.fx.add({ key: own.key, x: from.x, y: from.y, life: 0.7, from: 0.5, to: 0.15, vx: -p.face * 30 + (Math.random() - 0.5) * 60, vy: -20 + Math.random() * 40, gravity: 60, rotate: Math.random() * 6, spin: (Math.random() - 0.5) * 8, tint: own.tints?.[Math.floor(Math.random() * own.tints.length)], fade: 0.5, depth: 12.1 })
    else if (fire) {
      // Embers come off both of its edges and rise, each on its own way
      const [side, small] = [Math.random() < 0.5 ? 1 : -1, Math.random()]
      const edge = at(0.08 + Math.random() * 0.92, side * 3)
      this.fx.add({ key: fire === BLACK_FIRE && small > 0.5 ? 'emberBlack' : 'ember', x: edge.x, y: edge.y, life: 0.45 + Math.random() * 0.45, from: 0.2 + small * 0.2, to: 0.04, vx: -edge.on[1] * side * 40 - p.vx * 8 + (Math.random() - 0.5) * 50, vy: edge.on[0] * side * 25 - 45 - Math.random() * 45, gravity: -60, rotate: Math.random() * 6, spin: (Math.random() - 0.5) * 8, fade: 0.5, depth: 12.1 })
    }
    else if (vein?.kind === 'ink') this.fx.add({ key: 'streak', x: from.x, y: from.y, life: 0.5, from: 0.13, to: 0.05, tall: 2, rotate: Math.PI / 2, vx: p.vx * 12, gravity: 620, tint: vein.color, fade: 0.5, depth: 12.1 })
    else if (ink) this.fx.add({ key: p.cloak > 0 ? ['blot', 'blotRed', 'blotWhite'][Math.floor(Math.random() * 3)]! : 'blot', x: from.x, y: from.y + 3, life: 0.55, from: 0.2 + Math.random() * 0.1, to: 0.08, wide: 0.75, tall: 1.4, vx: p.vx * 12, gravity: 720, fade: 0.7, depth: 12.1 })
  }

  /** Where things on the player's sword are on the screen, following its outline exactly. Nothing while it is put away. */
  private onBlade(x: number, y: number): BladePoint | null {
    const point = bladeOf(this.look, this.posed)
    if (!point) return null
    const [wide, tall] = this.stretch
    const put = (k: number, off: number) => {
      const { x: px, y: py, half } = point(k, off)
      return { x: x + px * wide, y: y + py * tall, half }
    }
    return (k, off = 0) => {
      const [a, b] = [put(k - 0.02, 0), put(k + 0.02, 0)]
      const long = Math.hypot(b.x - a.x, b.y - a.y) || 1
      return { ...put(k, off), on: [(b.x - a.x) / long, (b.y - a.y) / long] }
    }
  }

  /** The small black goldfish that keeps to the sword: up one side of it, around the point and back down the other, now before it and now behind. */
  private swim(at: BladePoint, time: number) {
    const place = (t: number) => {
      const a = t * 2.6
      return at(0.55 + 0.47 * Math.sin(a), 10 * Math.cos(a) + 1.5 * Math.sin(t * 7))
    }
    const [now, next] = [place(time), place(time + 0.04)]
    const turn = Math.atan2(next.y - now.y, next.x - now.x)
    this.fx.add({ key: ['smallKoi', 'smallKoi2', 'smallKoi', 'smallKoi3'][Math.floor(time * 11) % 4]!, x: now.x, y: now.y, life: 0, from: 0.62, fade: 1, rotate: turn + Math.sin(time * 9) * 0.12, depth: Math.cos(time * 2.6) > -0.2 ? 12.7 : 9.8 })
  }

  /** The sword's own outline, so much wider all around, up to and past its point. */
  private lined(at: BladePoint, more: (k: number) => number, from = 0.03, to = 1): Joint[] {
    const joints: Joint[] = Array.from({ length: 21 }, (_, i) => {
      const k = from + ((to - from) * i) / 20
      const { x, y, half } = at(k)
      return { x, y, w: Math.max(0, half + more(k)), lit: 0 }
    })
    if (to === 1) joints.push({ ...at(1 + Math.max(0, more(1)) * 0.03), w: 0, lit: 0 })
    return joints
  }

  /** A sword that burns: hot all through, redder at the guard, with fire creeping along both of its edges and wisps winding around it. */
  private burnSword(g: GameObjects.Graphics, at: BladePoint, fire: Fire, time: number) {
    const black = fire === BLACK_FIRE
    const creep = (k: number) => Math.sin(k * 23 - time * 9) * 0.35 + Math.sin(k * 41 - time * 14) * 0.25
    const coat = (color: number, more: number, from?: number, to?: number) => band(() => g, this.lined(at, (k) => more + creep(k) * Math.min(1, Math.max(0, more)), from, to), ({ w }) => w, color, 1)
    coat(0x08080b, 3.3)
    coat(fire.edge, 2.4)
    coat(black ? fire.edge : fire.bright, 1.6, 0.05)
    // The steel between the two burning edges
    coat(fire.deep, 0.2)
    coat(fire.mid, -0.4, 0.4)
    this.wind(g, at, [fire.edge, fire.edge], black ? [fire.edge, fire.edge] : [fire.bright, fire.bright], time, 7.5)
  }

  /** Two strands that wind around the blade up to its point, seen only where they pass in front of it. */
  private wind(g: GameObjects.Graphics, at: BladePoint, rims: readonly [number, number], colors: readonly [number, number], time: number, wide = 5.5) {
    for (const n of [0, 1] as const) {
      const joints: Joint[] = Array.from({ length: 19 }, (_, i) => {
        const k = i / 18
        const a = k * 9 - time * 8 + n * Math.PI
        // Only in front of the blade, and thinner towards its edges
        return { ...at(0.1 + k * 0.8, Math.sin(a) * wide * (1 - k * 0.47)), w: Math.max(0, Math.cos(a) + 0.35) * 0.8 * Math.min(1, (1 - k) * 4), lit: 0 }
      })
      band(() => g, joints, ({ w }) => (w > 0.1 ? w + 0.7 : 0), rims[n], 1)
      band(() => g, joints, ({ w }) => w, colors[n], 1)
    }
  }

  /** Petals that wind up around the blade, close to the steel, now before it and now behind. */
  private leaf(at: BladePoint, tints: readonly number[], time: number) {
    for (let i = 0; i < 5; i++) {
      const k = (i / 5 + time * 0.32) % 1
      const a = k * 13 + i
      const { x, y, on } = at(0.08 + k * 0.92, Math.sin(a) * 4)
      this.fx.add({ key: 'petal', x, y, life: 0, from: 0.3 * Math.min(1, k * 6, (1 - k) * 6), fade: 1, rotate: Math.atan2(on[1], on[0]) + Math.cos(a) * 0.7, tint: tints[i % tints.length], depth: Math.cos(a) > 0 ? 12.15 : 9.8 })
    }
  }

  /** A sword covered in wet ink: a black coat with a ragged edge, two more colors flowing through it towards the point, and drops that gather under it. `close` keeps it all tight around the steel. */
  private inkSword(g: GameObjects.Graphics, at: BladePoint, [body, second, third]: readonly [number, number, number], time: number, close: boolean) {
    const [thick, loose] = close ? [0.9, 0.35] : [2.1, 1]
    const coat = (more: number) => this.lined(at, (k) => thick + (Math.sin(k * 15 - time * 5) * 0.7 + Math.sin(k * 31 + time * 3) * 0.5) * loose + more)
    // Drops hang from its lower side and grow long before they fall
    const drops = Array.from({ length: 5 }, (_, i) => {
      const turn = time * (0.7 + dice(i, 1) * 0.5) + dice(i, 2)
      const k = turn % 1
      return { ...at(0.2 + ((i + dice(Math.floor(turn), i)) / 5) * 0.72), long: (close ? 6 : 15) * k ** 1.6 + 3, color: [body, second, third][i % 3]! }
    })
    const hang = (x: number, y: number, long: number, color: number, more: number) => {
      const joints: Joint[] = [0, 0.45, 0.72, 0.88, 1].map((k, i) => ({ x, y: y + (long + more) * k, w: [3.2, 1.3, 2.1, 1.9, 0.2][i]! * (close ? 0.6 : 1) + more, lit: 0 }))
      band(() => g, joints, ({ w }) => w, color, 1)
    }
    const edge = third
    for (const { x, y, long } of drops) hang(x, y, long, edge, close ? 0.8 : 1.1)
    band(() => g, coat(close ? 0.9 : 1.2), ({ w }) => w, edge, 1)
    for (const { x, y, long, color } of drops) hang(x, y, long, color === third ? body : color, 0)
    band(() => g, coat(0), ({ w }) => w, body, 1)
    for (let i = 0; i < 5; i++) {
      const k = (i / 5 + time * 0.45) % 1
      const long = 0.2 + dice(i, 7) * 0.12
      const joints: Joint[] = Array.from({ length: 8 }, (_, n) => {
        const s = n / 7
        const place = 0.06 + k * 0.98 + (s - 0.5) * long
        return { ...at(clamp(place, 0.04, 1), (i % 2 ? 1.3 : -1.3) + Math.sin(place * 14 - time * 5) * 0.8), w: 2.3 * Math.sin(Math.PI * s ** 0.7) * Math.min(1, k * 6, (1 - k) * 6), lit: 0 }
      })
      band(() => g, joints, ({ w }) => w, i % 2 ? third : second, 1)
    }
    if (close) this.wind(g, at, [body, body], [third, second], time * 0.6)
  }

  /** What moves around the player while a True Realm lasts. */
  private drawRealms(p: Player, x: number, y: number) {
    const { blade } = this.world.run
    if (blade === 'magatsumi') this.drip(p, x, y)
    if (this.world.run.evo === 3 && p.state !== 'dead') this.drawFinal(p, x, y)
    if (p.elan > 0 && p.elanT > 0) {
      // Stronger with every blow on someone in the air: a ring under the feet, and a glint on the blade while a quick charge is left
      const k = Math.min(1, p.elan / 8)
      const left = Math.min(1, p.elanT / 40)
      this.fx.add({ key: 'ring', x, y: y + 2, life: 0, from: 0.3 + k * 0.14, tall: 0.2, alpha: (0.35 + k * 0.4) * left, fade: 1, rotate: 0, depth: 5.4 })
      if (this.options.motion !== 'none' && Math.random() < (0.06 + k * 0.2) * this.density) this.fx.add({ key: 'mark', x: x + (Math.random() - 0.5) * 60, y: y - 10 - Math.random() * 50, life: 0.4, from: 0.24 + k * 0.1, to: 0.06, vy: -120, tint: toNumber(palettes[blade].second), depth: 9.4 })
      if (p.quick === 'ready') {
        const { tip } = edgeOf(this.look, this.posed)
        this.fx.add({ key: 'mark', x: x + p.face * tip[0], y: y + tip[1], life: 0, from: 0.34 + (this.options.motion === 'none' ? 0 : Math.sin(this.clock * 14) * 0.08), fade: 1, rotate: this.clock * 2, depth: 12.6 })
      }
    }
    const around = (keys: readonly string[], count: number, far: number, size: number, turns: number, facing = false, tint?: number) => {
      for (let i = 0; i < count; i++) {
        const a = this.clock * turns + (i / count) * Math.PI * 2
        this.fx.add({ key: keys[i % keys.length]!, x: x + Math.cos(a) * far, y: y - 46 + Math.sin(a) * far * 0.34, life: 0, from: size, fade: 1, rotate: facing ? Math.atan2(Math.cos(a) * 0.34, -Math.sin(a)) : a, depth: Math.sin(a) > 0 ? 12 : 10, tint })
      }
    }
    if (p.imbue > 0) {
      // Blinks when it is about to run out
      if (p.imbue < 70 && Math.floor(this.clock * 10) % 2) return
      if (blade === 'koyoi') {
        this.fx.add({ key: 'lily', x, y: y + 2, life: 0, from: 0.62, tall: 0.3, fade: 1, depth: 5.5, tint: BLACK })
      }
      if (blade === 'kumeyuri') around(['cup', 'fan'], 4, 64, 0.5, 2)
      if (blade === 'kuregumo') {
        this.fx.add({ key: 'ring', x, y, life: 0, from: 0.42, tall: 0.26, fade: 1, rotate: 0, depth: 5.5 })
        const black = varied(this.world, 'kuregumo', 0)
        if (Math.random() < (black ? 0.16 : 0.1) + 0.16 * this.density) {
          const a = Math.random() * Math.PI * 2
          const b = a + 0.7 + Math.random() * 0.9
          this.bolts.add([x + Math.cos(a) * 34, y - 48 + Math.sin(a) * 44], [x + Math.cos(b) * 40, y - 48 + Math.sin(b) * 50], { width: black ? 2 : 1.1, life: black ? 0.15 : 0.12, glare: this.glare() })
        }
      }
    }
    // Blinks when it is about to run out
    const shown = (ticks: number) => ticks > 0 && (ticks > 70 || Math.floor(this.clock * 10) % 2 === 0)
    if (shown(p.rime)) {
      around(['spike'], 6, 74, 0.42, 1.2)
      this.fx.add({ key: 'ring', x, y, life: 0, from: (140 + 14 * this.world.run.skills[1]) / 130, tall: 0.2, alpha: 0.45, fade: 1, rotate: 0, depth: 5.5 })
    }
    if (p.plumes.length > 0) this.drawPlumes(p)
    if (p.rain > 0) this.drawRain(p)
    if (shown(p.mask)) around(['fan'], 3, 52, 0.55, 3)
    if (shown(p.share)) around(['cup'], 5, 74, 0.62, 1.6)
    if (shown(p.venom)) around(['cup'], 2, 60, 0.6, 2, false, 0xb58cff)
    if (shown(p.poiseT) && p.poise === POISE.most) this.fx.add({ key: 'halo', x, y: y - 46, life: 0, from: 0.46 + 0.03 * Math.sin(this.clock * 7), alpha: 0.45, fade: 1, rotate: this.clock * 1.5, depth: 9.5, tint: 0xf0d35e })
    if (p.stored > 0) around(['fishRed'], p.stored, 62, 0.3, 2.4, true)
    if (shown(p.boost)) {
      // Grows with the strength it gives
      const size = 0.55 + p.might * 0.05
      for (const way of [-1, 1]) this.fx.add({ key: 'halo', x, y: y - 46, life: 0, from: size + 0.04 * Math.sin(this.clock * 12), alpha: 0.75, fade: 1, rotate: way * this.clock * 5, depth: way < 0 ? 9.5 : 12, tint: way < 0 ? 0xff6a50 : 0xffd27a })
      if (Math.random() < (0.25 + p.might * 0.06) * this.density) this.fx.add({ key: 'mark', x: x + (Math.random() - 0.5) * 70, y: y - Math.random() * 80, life: 0.45, from: 0.45, to: 0.1, vy: -110, tint: Math.random() < 0.5 ? 0xff6a50 : 0xffd27a })
    }
    if (shown(p.pollen) && breathing(this.world)) this.fx.add({ key: 'ring', x, y: y - 46, life: 0, from: 0.5 + 0.03 * Math.sin(this.clock * 6), alpha: 0.7, fade: 1, rotate: this.clock * 2, depth: 9.5 })
    if (p.guard > 0 && varied(this.world, 'enten', 1)) this.fx.add({ key: 'halo', x, y: y - 46, life: 0, from: 0.7 + 0.08 * Math.sin(this.clock * 14), fade: 1, rotate: this.clock * 4, depth: 12, tint: 0xff8f80 })
    if (p.cloak > 0 && varied(this.world, 'enten', 2)) {
      this.fx.add({ key: 'halo', x, y: y - 46, life: 0, from: 0.5 + 0.05 * Math.sin(this.clock * 18), alpha: 0.8, fade: 1, rotate: -this.clock * 6, depth: 9.5, tint: 0xff5a4a })
      if (Math.random() < 0.5 * this.density) this.fx.add({ key: 'mark', x: x + (Math.random() - 0.5) * 60, y: y - 20 - Math.random() * 60, life: 0.4, from: 0.4, to: 0.1, vy: -90, tint: Math.random() < 0.5 ? 0xff6a50 : 0xffd27a })
    }
    if (p.night > 0) {
      const view = this.cameras.main.worldView
      this.lines.fillStyle(0x08060c, 0.34 * Math.min(1, p.night / 20)).fillRect(view.x - 20, view.y - 20, view.width + 40, view.height + 40)
    }
    // Until it leaves the player for the ring that closes in
    if (p.coil > (IRON[p.tier].ends ? WREATH.closes : 0))
      for (let i = 0; i < 9; i++) {
        const a = this.clock * 3 - i * 0.42
        this.fx.add({ key: i ? 'segment' : 'segmentHead', x: x + Math.cos(a) * 62, y: y - 46 + Math.sin(a) * 26, life: 0, from: 0.95, fade: 1, rotate: Math.atan2(Math.cos(a) * 26, -Math.sin(a) * 62), depth: Math.sin(a) > 0 ? 12.5 : 10 })
      }
    if (p.hush > 0) this.fx.add({ key: 'eye', x: this.cameraX, y: this.cameras.main.worldView.y + this.cameras.main.worldView.height * 0.2, life: 0, from: 1.5 + 0.05 * Math.sin(this.clock * 2), alpha: Math.min(0.55, p.hush / 60), fade: 1, depth: 3.5 })
  }

  /** Scattered Feathers: each hangs where a dash will take the player, behind everyone, swaying a little, and blinks before it is gone. */
  private drawPlumes({ plumes, plumesT }: Player) {
    if (plumesT < 90 && Math.floor(this.clock * 9) % 2) return
    const still = this.options.motion === 'none'
    const k = clamp((STREWN.stays - plumesT + this.between) / 16, 0, 1)
    const accent = toNumber(palettes.tobimune.accent)
    for (const { key, x, y } of plumes) {
      const sway = still ? 0 : Math.sin(this.clock * 2.6 + key * 1.7)
      const at = -y - 46 + sway * 4
      this.fx.add({ key: 'halo', x, y: at, life: 0, from: 0.2 * k, alpha: 0.55 * k, fade: 1, tint: accent, depth: 5.6 })
      this.fx.add({ key: 'plume', x, y: at, life: 0, from: 0.62 * k, alpha: 0.95 * k, fade: 1, rotate: -1.1 + sway * 0.16, depth: 9.4 })
    }
  }

  /** Kou's rain: slanting strokes over the whole view, under a darker sky. */
  private drawRain(p: Player) {
    const view = this.cameras.main.worldView
    const alpha = Math.min(1, p.rain / 40, (600 - p.rain) / 20 + 0.1)
    this.lines.fillStyle(0x0b1a2a, 0.2 * alpha).fillRect(view.x - 20, view.y - 20, view.width + 40, view.height + 40)
    const count = this.options.motion === 'full' ? 110 : 60
    const time = this.options.motion === 'none' ? 0 : this.clock
    const floor = view.y + view.height * GROUND_AT
    for (let i = 0; i < count; i++) {
      const lane = ((i * 61) % 211) / 211
      const fall = (time * (1.5 + (i % 5) * 0.2) + ((i * 83) % 197) / 197) % 1
      const long = 26 + (i % 4) * 10
      const x = view.x + lane * (view.width + 120) - fall * 90
      const y = view.y - 40 + fall * (floor - view.y + 40 + (i % 6) * 9)
      this.lines.lineStyle(i % 3 ? 1.6 : 2.6, i % 3 ? 0x8fc3ee : 0xeaf5fb, (i % 3 ? 0.32 : 0.5) * alpha).lineBetween(x, y, x - long * 0.17, y + long)
      if (fall > 0.93) this.lines.lineStyle(1.6, 0xeaf5fb, 0.4 * alpha).strokeEllipse(x - 8, (i % 6) * 9, 18 * (fall - 0.9) * 10, 5)
    }
  }

  /** The colors of lightning, black while that True Realm runs. */
  private glare() {
    return this.world.player.imbue > 0 && varied(this.world, 'kuregumo', 0) ? DARK : BLUE
  }

  /** One of the pictures of a flame, and either way round. */
  private flame(black = false) {
    return { key: `flame${black ? 'Black' : ''}${Math.random() < 0.5 ? '2' : ''}`, flip: Math.random() < 0.5 }
  }

  /** Dust from the feet: a puff with every other step, and a trail behind a slide. */
  private kickUp(p: Player, x: number, y: number) {
    if (this.density === 0 || (p.y > 0 && Math.abs(p.vy) > 0.01)) return
    if (p.state === 'slide' && this.clock > this.stepped) {
      this.stepped = this.clock + 0.035
      this.fx.add({ key: 'dust', x: x - p.face * 26, y: y - 5, life: 0.42, from: 0.09, to: 0.3, tall: 0.65, alpha: 0.6, vx: -p.face * 50, vy: -26, fade: 0.1, depth: 9 })
      this.fx.add({ key: 'streak', x: x + p.face * 6, y: y - 3, life: 0.12, from: 0.6, to: 0.2, vx: -p.face * 240, vy: -40, rotate: 0.2 * p.face, fade: 0.2, depth: 11.2 })
    } else if (['free', 'slash'].includes(p.state) && Math.abs(p.vx) > 3.4 && this.clock > this.stepped) {
      this.stepped = this.clock + (p.sprint ? 0.07 : 0.13)
      const way = Math.sign(p.vx)
      this.fx.add({ key: 'dust', x: x - way * 13, y: y - 4, life: 0.36, from: 0.045, to: p.sprint ? 0.2 : 0.14, tall: 0.7, alpha: 0.5, vx: -way * (30 + Math.random() * 30), vy: -14 - Math.random() * 16, fade: 0.1, depth: 9 })
    }
  }

  private shade(i: number, x: number, size: number, floor = 0) {
    const image = (this.shades[i] ??= this.add.image(0, 0, 'shade').setDepth(4))
    image.setPosition(x, 3 - floor).setScale(size).setVisible(true)
  }

  private drawFoes(dt: number) {
    const { foes } = this.world
    let icon = 0
    let shade = 1
    for (const foe of foes) {
      let image = this.foeImages.get(foe.key)
      if (!image) {
        image = this.add.image(0, 0, foe.boss ? 'who-boss' : `who-${foe.id}`).setOrigin(FRAME.footX / FRAME.w, FRAME.footY / FRAME.h).setDepth(foe.boss ? 9 : foe.type.still ? 8.8 : 10)
        this.foeImages.set(foe.key, image)
      }
      const stood = this.spot(foe.key, foe.x, foe.y)
      const coming = foe.state === 'intro' ? this.coming(foe) : null
      const felt = this.feel(foe)
      const { stance } = felt
      // Not while a blow holds everyone still
      if (this.world.hold === 0) steady(stance, stood.x, foe.state === 'walk', dt)
      const [x, y] = [stance.x + (coming?.dx ?? 0), stood.y - (coming?.dy ?? 0)]
      const { size } = foe.type
      const scale = size / (foe.boss ? BOSS_FINE : this.sheets.get(foe.id)!.detail)
      const waiting = foe.state === 'windup'
      const move = foe.moves[foe.move]!
      // Trembles as it is about to strike
      const windup = move.windup * haste(this.world, foe)
      const near = waiting && foe.t > windup - 12
      felt.flash = Math.max(0, felt.flash - dt)
      felt.jar *= Math.exp(-dt * 15)
      felt.bar += (foe.hp - felt.bar) * (foe.hp > felt.bar ? 1 : 1 - Math.exp(-dt * 5))
      const tremble = near && this.options.motion === 'full' ? Math.sin(this.clock * 90) * 1.6 : 0
      // Structures come up out of the ground
      const grown = foe.type.still && foe.state === 'arrive' ? clamp(foe.t / 16, 0.05, 1) : 1
      const act = actingOf(foe, { t: this.since(foe.key, `${foe.state}${foe.move}`, foe.t), windup, rises: risesFor(foe), x, clock: foe.status.frozen > 0 || this.options.motion === 'none' ? 0 : this.clock, runs: runs(foe), walks: stance.walks })
      if (foe.boss) this.poseBoss(foe, act, x, y, dt)
      else image.setTexture(`who-${foe.id}`, this.foeFrame(foe, act))
      image
        .setPosition(x + tremble + felt.jar, y)
        // Gives under a blow
        .setScale(scale * foe.face * (1 - Math.min(0.14, Math.abs(felt.jar) * 0.012)), scale * grown * (1 + Math.min(0.1, Math.abs(felt.jar) * 0.008)))
        // What stands in the ground sways instead
        .setRotation(foe.type.still && this.options.motion !== 'none' ? felt.jar * 0.006 + (waiting ? Math.sin(this.clock * 26) * 0.03 : 0) : 0)
        .setAlpha((foe.state === 'dead' ? 1 - clamp((foe.t - FALL + 6) / 16, 0, 1) : 1) * (coming?.alpha ?? 1) * (foe.id === 'shade' ? 0.82 : 1))
      this.layDown(foe, image)
      if (felt.flash > 0) image.setTintFill(0xebe7df)
      else if (near && Math.floor(this.clock * 20) % 2 && this.options.motion !== 'none') image.setTint(0xffd9c0)
      else if (foe.status.frozen > 0) image.setTint(0xa9d8ee)
      else image.clearTint()
      if (foe.id === 'shadow') this.drawPeerless(foe, x, y)
      if (!alive(foe)) continue
      if ((coming?.alpha ?? 1) > 0) this.shade(shade++, x, size, floorAt(this.world, foe.x, foe.y))
      if (foe.state === 'intro') continue
      if (foe.seals !== null) this.drawLink(foe, x, y)

      const top = y - tall(foe) - 18
      if (waiting) {
        // Exactly where it lands
        telegraph(this.world, this.below, this.above, foe, stood.x, y, top)
        if (!this.cutting) this.fx.add({ key: 'mark', x, y: top - 24, life: 0, from: (foe.boss ? 0.62 : 0.4) * (near ? 1.35 : 1), fade: 1, rotate: near ? 0.785 : 0, depth: 14.7, tint: near ? 0xffffff : 0xffb08c })
      }
      if (foe.status.frozen > 0) this.icon(icon++, 'ice', x, y - 45 * size, size)
      if (foe.ward > 0) this.icon(icon++, 'ward', x, y - 48 * size, size)
      let slot = 0
      for (const status of ['stunned', 'cracked', 'zapped', 'drenched', 'burning', 'soaked', 'drunk', 'charred', 'marked', 'blinded', 'slowed'] as const) {
        if (foe.status[status] <= 0 || slot > 3 || this.cutting) continue
        this.icon(icon++, `is-${status}`, x - 24 + slot++ * 18, top - 8, 0.8)
      }
      if (foe.status.burning > 0 && Math.random() < 0.12 * this.density) this.fx.add({ ...this.flame(), x: x + (Math.random() - 0.5) * 30, y: y - Math.random() * 70, life: 0.4, from: 0.35, to: 0.1, vy: -60, depth: 11 })
      if (foe.status.charred > 0 && Math.random() < 0.12 * this.density) this.fx.add({ ...this.flame(true), x: x + (Math.random() - 0.5) * 30, y: y - Math.random() * 70, life: 0.45, from: 0.34, to: 0.1, vy: -50, depth: 11 })
      this.drawGrowths(foe, x, y)
      if (this.world.rallied && !foe.type.rallies && !foe.type.still && foe.state !== 'arrive')
        // Two strokes upwards: stronger while the flag stands
        for (const up of [0, 6]) this.lines.lineStyle(2.4, 0xe2675c, 0.95).lineBetween(x + 26, top + 8 - up, x + 31, top + 3 - up).lineBetween(x + 31, top + 3 - up, x + 36, top + 8 - up)
      if (foe.type.shield && foe.shield > 0 && !this.cutting) for (let i = 0; i < foe.type.shield; i++) this.above.fillStyle(i < foe.shield ? 0xd8c48c : 0x3a3840, 0.95).fillRect(x - 20 + i * 11, top - 8, 9, 4)
      if (!this.cutting && !foe.boss && !foe.type.name && foe.hp < foe.maxHp) {
        const share = (hp: number) => 46 * clamp(hp / foe.maxHp, 0, 1)
        this.above.fillStyle(0x08080b, 0.92).fillRect(x - 25, top - 1, 50, 9)
        this.above.fillStyle(0xfff1e2).fillRect(x - 23, top + 1, share(felt.bar), 5)
        this.above.fillStyle(foe.seals === null ? 0xe2604c : GOLD).fillRect(x - 23, top + 1, share(foe.hp), 5)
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

  /** Anyone but a boss lies flat on their back in the air, and gets up again from the ground. */
  private layDown(foe: Foe, image: GameObjects.Image) {
    if (foe.boss || foe.type.still || (foe.state !== 'aloft' && foe.state !== 'land')) return
    const t = this.since(foe.key, `${foe.state}${foe.move}`, foe.t)
    const eased = (k: number) => k * k * (3 - 2 * k)
    const high = tall(foe)
    if (foe.state === 'land') {
      // Its fall is drawn from the feet, and it lies where its middle came down
      image.setPosition(image.x + foe.face * high * 0.42 * (1 - eased(clamp((t / RECOVERS - 0.34) / 0.44, 0, 1))), image.y)
      return
    }
    const flat = eased(clamp(t / 9, 0, 1))
    const rocks = this.options.motion !== 'none' ? Math.sin(this.clock * 7 + foe.key) * 0.07 + clamp(foe.vy, -8, 8) * 0.018 : 0
    // Their middle stays where it is in the fight
    image.setRotation(-foe.face * (Math.PI / 2) * flat * (1 + rocks * 0.6))
    image.setPosition(image.x + foe.face * high * 0.5 * flat, image.y - high * 0.42 * flat)
  }

  /** Petals stuck in someone, and White Requiem's lilies as they grow on them. */
  private drawGrowths(foe: Foe, x: number, y: number) {
    const [high, wide] = [tall(foe), 13 * foe.type.size]
    if (foe.petals > 0 || foe.lilies > BLOOMS.rests) this.drawBrand(foe, x, y)
    for (let i = 0; i < foe.petals; i++) {
      const [a, b] = [((i * 37) % 11) / 11 - 0.5, ((i * 53 + 7) % 13) / 13]
      this.fx.add({ key: 'petal', x: x + a * wide * 2, y: y - high * (0.25 + b * 0.55), life: 0, from: 0.62 * (foe.fuse > 0 ? 1.35 : 1), fade: 1, rotate: a * 5 + (foe.x < this.stood.x ? 0.4 : 2.7), tint: foe.fuse > 0 ? 0xffffff : 0xf6c3d6, depth: 11.4 })
    }
    if (foe.lilies <= BLOOMS.rests) return
    const k = 1 - (foe.lilies - BLOOMS.rests) / BLOOMS.grows
    const swell = k > 0.85 && this.options.motion !== 'none' ? 1 + Math.sin(this.clock * 40) * 0.08 : 1
    for (let i = 0; i < 4; i++) {
      const open = clamp(k * 1.7 - i * 0.2, 0, 1)
      if (open > 0) this.fx.add({ key: 'lily', x: x + (i % 2 ? 1 : -1) * wide * (0.35 + (i % 3) * 0.25), y: y - high * (0.18 + i * 0.22), life: 0, from: (0.1 + (i % 2) * 0.03) * open * swell, fade: 1, rotate: (i % 2 ? 0.5 : -0.5) + i * 0.1, depth: 11.4 })
    }
  }

  /** Marks whoever Palebloom has caught: a lily opens under their feet, and a ring of petals over their head closes until it all bursts. */
  private drawBrand(foe: Foe, x: number, y: number) {
    const still = this.options.motion === 'none'
    const { size } = foe.type
    const blooms = foe.lilies > BLOOMS.rests
    // 1 just before it bursts
    const k = blooms ? 1 - (foe.lilies - BLOOMS.rests) / BLOOMS.grows : foe.fuse > 0 ? 1 : foe.petals / PETALS.most
    const time = still ? 0 : this.clock
    const floor = -floorAt(this.world, foe.x, foe.y)
    if (!foe.boss) this.fx.add({ key: 'lily', x, y: floor + 3, life: 0, from: (0.34 + k * 0.16) * size, tall: 0.26, alpha: 0.75, fade: 1, rotate: 0, depth: 5.6, tint: 0xf6c3d6 })
    this.fx.add({ key: 'ring', x, y: floor + 3, life: 0, from: (0.26 + k * 0.08) * size, tall: 0.22, alpha: 0.7, fade: 1, rotate: 0, depth: 5.7, tint: 0xf0a3c2 })
    const [up, far] = [y - tall(foe) - (foe.boss ? 26 : 12), (30 - k * 11) * Math.sqrt(size)]
    const count = blooms ? 6 : Math.min(6, foe.petals)
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + time * (1.6 + k * 4)
      this.fx.add({ key: 'petal', x: x + Math.cos(a) * far, y: up + Math.sin(a) * far * 0.36, life: 0, from: 0.5 + k * 0.14, fade: 1, rotate: a + 1.2, depth: Math.sin(a) > 0 ? 11.6 : 8.9, tint: k > 0.8 && Math.floor(time * 16) % 2 ? 0xffffff : 0xf0a3c2 })
    }
  }

  private icon(i: number, key: string, x: number, y: number, size: number) {
    const image = (this.icons[i] ??= this.add.image(0, 0, key).setDepth(14.5))
    image.setTexture(key).setPosition(x, y).setScale(size / 2).setVisible(true)
  }

  /** How a boss looks. The Peerless One changes once he holds his blade. */
  private guise(foe: Foe) {
    return foeLooks[foe.id === 'shadow' && foe.phase === 2 && (foe.state !== 'rise' || foe.t > risesFor(foe) * 0.6) ? 'armed' : (foe.id as BossId)]
  }

  /** Draws a boss as it stands right now. */
  private poseBoss(foe: Foe, act: Act, x: number, y: number, dt: number) {
    const still = this.options.motion === 'none'
    const { look, manner } = this.guise(foe)
    if (foe.state === 'windup' && this.bossWas !== 'windup') this.bossTurn++
    this.bossWas = foe.state
    const comes = foe.state === 'intro' && !still
    const target = comes ? arrival(foe.id as BossId, this.world.phaseT + this.between) : actPose(act, foe, manner, runs(foe), this.bossTurn)
    const body = (this.bossBody ??= createBody(look))
    const held = this.world.hold > 0 || foe.status.frozen > 0 ? 0.15 : 1
    const drift: Pair = [-foe.vx * foe.face * 60, foe.vy * 42]
    if (this.bossRound !== `${foe.face}`) {
      body.mirror()
      this.bossRound = `${foe.face}`
    }
    const pose = still ? target : body.follow(target, comes ? 'comes' : `${act.part}${manner}`, settling(act.part), dt * held)
    const { context } = this.stage
    context.clearRect(0, 0, this.stage.width, this.stage.height)
    context.save()
    context.scale(BOSS_FINE, BOSS_FINE)
    context.translate(FRAME.footX, FRAME.footY)
    drawFigure(context, look, pose, still ? undefined : body.dress(pose, dt * held, drift))
    context.restore()
    this.bossPosed = look.sword ? pose : null
    const { tip } = edgeOf(look, pose)
    this.bossTip = { x: x + tip[0] * foe.face * foe.type.size, y: y + tip[1] * foe.type.size }
    this.stage.refresh()
    const kind = foe.moves[foe.move]?.kind
    if (foe.state === 'strike' && (kind === 'rush' || kind === 'leap') && !still && this.clock > this.bossEcho) {
      this.bossEcho = this.clock + 0.05
      this.trail(x, y, foe.face, this.options.motion === 'full' ? 0.42 : 0.24, { from: this.stage, color: foe.id === 'shadow' ? '#8f78c4' : '#d9694a', size: foe.type.size })
    }
  }

  private coming(foe: Foe): Entrance {
    const { phaseT } = this.world
    return this.options.motion === 'none' ? { dx: 0, dy: 0, alpha: 1 } : entrance(foe.id as BossId, phaseT + this.between)
  }

  private foeFrame(foe: Foe, { part, k }: Act) {
    const { strips } = this.sheets.get(foe.id)!
    const { at, count } = strips[part] ?? strips.idle!
    // Loops never reach the end of their round, and everything else holds its last picture
    return at + clamp(Math.floor(k * count), 0, count - 1)
  }

  /** What waits on the ledges, bobbing in its own light, with an arrow while the player hasn't found it. */
  private drawGifts() {
    const { gifts } = this.world
    const time = this.options.motion === 'none' ? 0 : this.clock
    for (const gift of gifts) {
      let image = this.gifts.get(gift.key)
      if (!image) this.gifts.set(gift.key, (image = this.add.image(0, 0, `gift-${gift.kind}`).setDepth(8.6).setScale(0.55)))
      const y = -gift.y - 34 + Math.sin(time * 2.4 + gift.key) * 5
      image.setPosition(gift.x, y).setVisible(gift.t >= 0)
      if (gift.t < 0) continue
      this.fx.add({ key: 'halo', x: gift.x, y, life: 0, from: 0.34 + 0.03 * Math.sin(time * 3), alpha: 0.8, fade: 1, rotate: time * 0.8, depth: 8.5, tint: giftTints[gift.kind] })
      if (Math.abs(this.world.player.x - gift.x) < 380) arrows(this.above, gift.x, y - 30, 0, 1, giftTints[gift.kind], time, 0.85, 7)
    }
    for (const [key, image] of this.gifts)
      if (!gifts.some((gift) => gift.key === key)) {
        image.destroy()
        this.gifts.delete(key)
      }
  }

  /** Last Call's copies of the player: see-through, in the blade's color, and drawn beforehand, so that they cost next to nothing. */
  private drawClones() {
    const { clones } = this.world
    const tint = toNumber(palettes[this.world.run.blade].accent)
    for (const clone of clones) {
      if (clone.wait > 0) continue
      const { x, y } = this.spot(clone.key, clone.x, clone.y)
      let image = this.cloneImages.get(clone.key)
      if (!image) {
        image = this.add.image(x, y, 'who-copy').setOrigin(FRAME.footX / FRAME.w, FRAME.footY / FRAME.h).setDepth(10.5).setTint(mixed(tint))
        this.cloneImages.set(clone.key, image)
        this.fx.add({ key: 'haze', x, y: y - 44, life: 0.5, from: 0.2, to: 0.55, alpha: 0.6, fade: 0.2 })
      }
      const { detail, strips } = this.sheets.get('copy')!
      const { at, count } = clone.cuts ? strips[`cut${clone.step}`]! : strips.run!
      const k = clone.cuts ? clone.t / slashes[clone.step]!.next : (this.options.motion === 'none' ? 0 : (this.clock * 1.6 + clone.key * 0.3) % 1)
      image.setTexture('who-copy', at + clamp(Math.floor(k * count), 0, count - 1)).setPosition(x, y).setScale(clone.face / detail, 1 / detail).setAlpha(0.62 * Math.min(1, clone.life / 30))
      if (clone.cuts && clone.t === slashes[clone.step]!.from + 1) this.fx.add({ key: 'slash2', x: x + clone.face * 46, y: y - 46, life: 0.16, from: 0.36, to: 0.5, vx: clone.face * 120, flip: clone.face < 0, alpha: 0.55, tint, fade: 0.3, depth: 11 })
    }
    for (const [key, image] of this.cloneImages)
      if (!clones.some((clone) => clone.key === key)) {
        this.fx.add({ key: 'haze', x: image.x, y: image.y - 44, life: 0.5, from: 0.3, to: 0.6, alpha: 0.5, fade: 0.2 })
        image.destroy()
        this.cloneImages.delete(key)
      }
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
        this.launch(shot, x)
      }
      this.dressShot(image, shot, x, y)
    }
    for (const [key, image] of this.shotImages)
      if (!shots.some((shot) => shot.key === key)) {
        image.destroy()
        this.shotImages.delete(key)
      }
  }

  private warnShot({ kind, mine, x, y, w, h, vx, wait }: Shot) {
    if (mine) return
    const g = this.below
    if (kind === 'barb') {
      // Something is coming up out of the ground here
      const [k, floor] = [clamp(1 - wait / 45, 0, 1), Math.max(0, y - 24 > 60 ? y - 24 : 0)]
      warnSpot(g, x, floor, w, h, k)
      g.lineStyle(3, 0xffd9c0, 0.4 + k * 0.6)
      for (const at of [-0.5, 0, 0.5]) g.lineBetween(x + at * w, -floor, x + at * w * 0.8, -floor - k * h * 0.6)
      return
    }
    if (kind === 'needle' || kind === 'crescent' || kind === 'shear' || kind === 'redwing') {
      // The line it will take
      const view = this.cameras.main.worldView
      const k = clamp(1 - wait / 32, 0.15, 1)
      const to = vx > 0 ? view.right : view.left
      g.fillStyle(0xf0704f, 0.2 * k).fillRect(Math.min(x, to), -y - h, Math.abs(to - x), h * 2)
      g.lineStyle(3, 0xffc2a6, 0.8 * k).lineBetween(x, -y, to, -y)
      return
    }
    if (kind === 'drop') {
      const k = clamp(1 - wait / 46, 0, 1)
      // One from the sky comes down on whatever is under it
      const floor = y > 400 ? floorAt(this.world, x, 340) : Math.max(0, y - 24)
      warnSpot(g, x, floor, w * 1.15, y > 400 ? 26 : h, k)
    } else if (kind === 'quake') g.lineStyle(5, 0xf0704f, 0.8).lineBetween(x - 24, 20 - y, x + 24, 20 - y)
  }

  /** The first moment of something that only lasts a few ticks, drawn for longer than it hurts. */
  private launch({ kind, vx, vy, w, y }: Shot, x: number) {
    const floor = y - 24
    if (vx || vy) return
    if (kind === 'barb') this.fx.add({ key: 'px-bramble', x, y: 8 - floor, life: 0.42, from: w / 62, tall: 1.2, originY: 0.97, fade: 0.45, depth: 12.3 })
    if (kind === 'drop') this.fx.add({ ...this.flame(), x, y: -floor - w * 0.5, life: 0.36, from: w / 30, to: w / 44, fade: 0.35, depth: 12.3 })
  }

  /** One flying slash of black ink, which runs dry behind it and drips. */
  private dressInk(shot: Shot, x: number, y: number, angle: number, set: (key: string, size: number, rotate?: number) => unknown) {
    const size = shot.damage > 15 ? 0.7 : 0.54
    set(Math.floor(this.clock * 12) % 2 === 0 ? 'inkSlash' : 'inkSlash2', size, angle)
    if (this.options.motion === 'none' || Math.random() > 0.55 * this.density) return
    const [cos, sin, off] = [Math.cos(angle), Math.sin(angle), (Math.random() - 0.5) * 120 * size]
    const at = { x: x - cos * 70 * size - sin * off, y: y - sin * 70 * size + cos * off }
    this.fx.add({ key: 'blot', ...at, life: 0.5, from: 0.3 * size + Math.random() * 0.16, to: 0.05, wide: 0.75, tall: 1.5, vx: cos * 50, vy: sin * 50 + 10, gravity: 460, fade: 0.6, depth: 10.8 })
  }

  private dressShot(image: GameObjects.Image, shot: Shot, x: number, y: number) {
    const { kind, vx, vy } = shot
    const way = vx < 0 ? -1 : 1
    const beat = Math.floor(this.clock * 12) % 2 === 0
    const angle = Math.atan2(-vy, vx)
    const set = (key: string, size: number, rotate = 0) => image.setTexture(key).setScale(size * (this.details.get(key) ?? 1)).setRotation(rotate)
    image.setPosition(x, y)
    if (shot.iced) {
      // As it was when the cold caught it
      this.fx.add({ key: 'ice', x, y, life: 0, from: 0.4 + (shot.iced > 88 ? (shot.iced - 88) * 0.03 : 0), alpha: 0.75 * Math.min(1, shot.iced / 14), fade: 1, depth: 12.1 })
      image.setTint(0xa9d8ee).setAlpha(0.85)
      return
    }
    switch (kind) {
      case 'fish':
        this.dressInk(shot, x, y, angle, set)
        break
      case 'petal':
        set('petal', shot.seeks ? 1.5 : 1.1, angle + this.clock * 9)
        if (shot.seeks) this.fx.add({ key: 'petal', x: x - Math.cos(angle) * 12, y: y - Math.sin(angle) * 12, life: 0.26, from: 0.9, to: 0.2, rotate: angle, alpha: 0.6, fade: 0.2, tint: 0xf0a3c2, depth: 10.9 })
        this.fx.add({ key: 'streak', x: x - way * 20, y, life: 0.12, from: 0.6, to: 0.2, wide: 1.1, rotate: angle, tint: 0xf0a3c2, alpha: 0.7, fade: 0.2, depth: 11 })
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
        // The tailwind sends off a feather. The cards send a cut of air, in the blade's own color
        if (shot.stage === 1) set('plume', 0.5, angle)
        else set('slash', 0.75).setFlipX(way < 0)
        break
      case 'dragonfly':
        set(`dragonfly${shot.w > 40 ? 'Red' : ''}${beat ? '' : '2'}`, shot.w > 40 ? [0.95, 1.2, 1.6, 1.6][shot.stage ?? 2]! : [0.32, 0.6, 0.95, 0.95][shot.stage ?? 1]!, angle)
        // The great ones carry a cut of air before them and leave motes behind
        if ((shot.stage ?? 0) >= 2 && shot.w <= 40) {
          this.fx.add({ key: 'slash2', x: x + way * 34, y, life: 0, from: 0.42, fade: 1, flip: way < 0, alpha: 0.85, depth: 11 })
          this.fx.add({ key: 'streak', x: x - way * 60, y, life: 0.18, from: 1.3, to: 0.4, wide: 1.8, flip: way < 0, tint: 0xb096e6, fade: 0.2, depth: 11 })
          if (Math.random() < 0.5 * this.density) this.fx.add({ key: 'mote', x: x - way * 40, y: y + (Math.random() - 0.5) * 40, life: 0.4, from: 0.7, to: 0.1, vx: -way * 60, rotate: angle, depth: 11 })
        }
        if (shot.w > 40) {
          this.fx.add({ key: 'streak', x: x - way * shot.w * 1.8, y, life: 0.2, from: 1.6, to: 0.6, wide: 2, flip: way < 0, fade: 0.2, depth: 11 })
        }
        break
      case 'crawler': {
        const wave = Math.sin(this.clock * 22) * 2
        // Its tail follows the way it came: around the edge it has just climbed over, too
        set('segmentHead', 1, angle).setPosition(x, y - 4 + wave)
        if (!this.trod.has(shot.key)) this.trod.set(shot.key, [])
        const trod = this.trod.get(shot.key)!
        trod.push({ x, y: y - 4 })
        if (trod.length > 60) trod.shift()
        let [last, left] = [{ x, y: y - 4 }, 17]
        let made = 0
        for (let i = trod.length - 1; i >= 0 && made < 6; i--) {
          const here = trod[i]!
          const far = Math.hypot(here.x - last.x, here.y - last.y)
          if (far > 60) break
          if (far < left) continue
          made++
          this.fx.add({ key: 'segment', x: here.x, y: here.y + Math.sin(this.clock * 22 - made) * 2, life: 0, from: 0.95 - made * 0.05, fade: 1, rotate: Math.atan2(last.y - here.y, last.x - here.x), depth: 11 })
          ;[last, left] = [here, 17]
        }
        if (Math.random() < 0.5 * this.density) this.fx.add({ key: 'dust', x: x - way * 20, y: y + 12, life: 0.4, from: 0.05, to: 0.2, vx: -way * 30, vy: -30, fade: 0.1, depth: 9 })
        break
      }
      case 'segment':
        set('segmentHead', 1.25, angle)
        for (const i of [1, 2, 3]) this.fx.add({ key: 'segment', x: x - Math.cos(angle) * i * 24, y: y - Math.sin(angle) * i * 24, life: 0, from: 1.25, fade: 1, rotate: angle, depth: 11 })
        break
      case 'flood':
        set('flood', 1.15).setFlipX(way < 0).setPosition(x, y - 28)
        break
      case 'spike': {
        const grow = clamp((ICE - shot.life) / 5, 0.2, 1) * clamp(shot.life / 6, 0, 1)
        set('spike', 1).setPosition(x, y + 34 - 38 * grow)
        image.scaleY *= grow
        image.setAlpha(shot.damage ? 0.9 : 0.6)
        break
      }
      case 'arrow':
        set('arrow', shot.grand ? 1.45 : 1.1, angle)
        if (shot.grand) this.drawGrand(shot, x, y, angle)
        break
      case 'lantern':
        set('lantern', 1, Math.sin(this.clock * 8) * 0.4)
        break
      case 'drop':
        // The burst a cinder foe leaves has no falling part
        if (vy === 0) set('flame', 2.2)
        else set('rock', 0.95, this.clock * 5)
        break
      case 'wisp':
        set('wisp', (shot.grand ? 1 : 0.8) + 0.06 * Math.sin(this.clock * 9 + shot.key), angle)
        if (shot.grand) this.drawGrand(shot, x, y, angle)
        if (Math.random() < 0.3 * this.density) this.fx.add({ key: 'dust', x: x - vx * 4, y: y + vy * 4, life: 0.35, from: 0.09, to: 0.02, alpha: 0.6, tint: 0x9fd3cc, depth: 11 })
        break
      case 'needle':
        set(this.textures.exists('px-needle') ? (beat ? 'px-needle' : 'px-needle2') : 'arrow', 0.95, angle)
        if (this.density > 0) this.fx.add({ key: 'streak', x: x - way * 70, y, life: 0.12, from: 1.1, to: 0.4, wide: 1.6, alpha: 0.5, flip: way < 0, fade: 0.2, tint: 0xc9b8f0, depth: 11 })
        break
      case 'barb':
        if (vx || vy) set('px-barb', 0.95, angle)
        else image.setVisible(false)
        break
      case 'crescent':
        set('px-crescent', (shot.h * 2.2) / 236).setFlipX(way < 0)
        break
      case 'shear':
        // Flat, at the height of the chest
        set('px-shear', 0.86 + (beat ? 0.04 : 0)).setFlipX(way < 0)
        this.fx.add({ key: 'streak', x: x - way * 96, y: y + (beat ? 4 : -4), life: 0.14, from: 1.6, to: 0.5, wide: 1.8, flip: way < 0, fade: 0.2, tint: 0xb096e6, depth: 11.8 })
        if (Math.random() < 0.5 * this.density) this.fx.add({ key: 'px-drop', x: x - way * 60, y, life: 0.4, from: 0.5, to: 0.1, vx: -way * 40, gravity: 500, fade: 0.5, depth: 11.8 })
        break
      case 'redwing':
        set(beat ? 'px-redwing' : 'px-redwing2', 1.35, angle)
        this.fx.add({ key: 'streak', x: x - way * 100, y, life: 0.2, from: 1.8, to: 0.6, wide: 2, alpha: 0.8, flip: way < 0, tint: 0xf0705f, fade: 0.2, depth: 11 })
        this.fx.add({ key: 'slash', x: x + way * 40, y, life: 0, from: 0.62, fade: 1, flip: way < 0, alpha: 0.8, tint: 0xff8f80, depth: 11.6 })
        break
      case 'quake':
        set('quake', 0.95).setPosition(x, y - (beat ? 3 : 0)).setFlipX(way < 0)
    }
  }

  private drawZones(dt: number) {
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
        image.setAlpha(alpha * (zone.kind === 'smoke' ? 0.5 : zone.kind === 'lily' ? (i ? 0.8 : 0.55) : zone.kind === 'pool' ? 0.7 : 1))
        if (zone.kind === 'bed') return
        if (zone.kind === 'smoke') image.setScale((opened * Math.min(1, zone.w / 110) * (0.85 + 0.08 * Math.sin(this.clock * 1.6 + i * 2))) / 1.5).setX(zone.x + (i - 1) * Math.max(78, zone.w * 0.56) * Math.min(1, zone.w / 110) + Math.sin(this.clock * 0.9 + i) * 8)
        else if (zone.kind === 'lily') image.setPosition(zone.x, -zone.y - (i ? 0 : 165)).setScale((opened * (i ? 0.5 : 2.1 + Math.min(1, zone.w / 2400) * 0.9) * (1 + (zone.t % LILY > 28 ? 0.06 : 0))) / 2).setRotation(i ? this.clock + i : Math.sin(this.clock * 0.7) * 0.06)
        else if (zone.kind === 'pool') image.setScale(((zone.w / 300) * opened * (1 + 0.03 * Math.sin(this.clock * 5))) / 2, (1.2 * opened) / 2)
        else if (zone.kind === 'garden') image.setScale(((zone.w / 210) * opened) / 2, (opened * (1 + 0.04 * Math.sin(this.clock * 4))) / 2)
        else image.setScale(((zone.w / 146) * opened) / 2)
      })
      if (zone.kind === 'bed') this.drawBed(zone, images, alpha)
      if (zone.kind === 'lily') this.drawField(zone, alpha)
      if (zone.kind === 'lily') for (const [i, image] of images.entries()) if (i) image.setPosition(zone.x + Math.cos(this.clock * 0.9 + i * 1.26) * Math.min(260, zone.w), -zone.y - 26 - 20 * Math.sin(this.clock * 1.7 + i * 2))
    }
    for (const zone of zones)
      if (zone.kind === 'garden' && Math.random() < 0.4 * this.density) this.fx.add({ key: 'px-flit', x: zone.x + (Math.random() - 0.5) * zone.w * 1.8, y: -zone.y, life: 0.9, from: 0.3, to: 0.12, vy: -110, vx: (Math.random() - 0.5) * 60, wide: 0.7, fade: 0.4, depth: 12 })
    for (const zone of zones) if (zone.kind === 'wreath') drawWreath(this.fx, zone, this.stood, this.between, this.density)
    if (this.world.run.blade === 'magatsumi') this.garden.update(this.world, { clock: this.clock, dt, still: this.options.motion === 'none', density: this.density, view: this.cameras.main.worldView, lines: this.below })
    for (const zone of zones) {
      if (zone.kind !== 'pool' || this.density === 0) continue
      // Spray circling inwards
      for (const i of [0, 1, 2]) {
        const a = this.clock * 5 + i * 2.1
        const far = zone.w * (0.95 - ((this.clock * 0.7 + i / 3) % 1) * 0.8)
        this.fx.add({ key: 'drop', x: zone.x + Math.cos(a) * far, y: 4 - zone.y + Math.sin(a) * far * 0.17, life: 0.25, from: 1.1, to: 0.4, rotate: a + Math.PI / 2, vy: -30, depth: Math.sin(a) > 0 ? 12 : 6 })
      }
    }
    for (const [key, images] of this.zoneImages)
      if (!zones.some((zone) => zone.key === key)) {
        for (const image of images) image.destroy()
        this.zoneImages.delete(key)
      }
  }

  /** How far the great lily reaches: small ones open along the ground, one after another from its stem outwards, and strike together with it. */
  private drawField(zone: Zone, alpha: number) {
    const still = this.options.motion === 'none'
    const { x: left, width } = this.cameras.main.worldView
    const t = zone.t + (still ? 0 : this.between)
    const snap = Math.max(0, 1 - ((t + 1) % LILY) / 8)
    const apart = 74
    for (let i = Math.ceil(Math.max(left - 40, zone.x - zone.w) / apart); i * apart <= Math.min(left + width + 40, zone.x + zone.w); i++) {
      const x = i * apart + (((i * 37) % 17) - 8) * 2
      const open = clamp((t - Math.abs(x - zone.x) / 34) / 12, 0, 1)
      if (open === 0) continue
      const sway = still ? 0 : Math.sin(this.clock * 2 + i * 1.7)
      this.fx.add({ key: 'lily', x: x + sway * 3, y: 2 - floorAt(this.world, x, 340) - (9 + (((i * 23) % 11) + 11) % 11) * open, life: 0, from: (0.17 + ((((i * 13) % 7) + 7) % 7) * 0.012) * open * (1 + snap * 0.35), tall: 0.72, alpha: 0.6 * alpha, fade: 1, rotate: sway * 0.1, depth: 6.4 })
    }
    if (snap < 0.9 || this.cutAt === zone.t) return
    this.cutAt = zone.t
    const patches = covered(this.world, zone)
    for (const foe of this.world.foes)
      if (alive(foe) && foe.x > left - 60 && foe.x < left + width + 60 && caught(patches, zone, foe)) this.fx.add({ key: 'lily', x: foe.x, y: -foe.y - 40, life: 0.34, from: 0.12, to: 0.62, spin: 1.4, alpha: 0.7, fade: 0.35, depth: 12.4 })
  }

  /** Yuri: lilies open one after another as the bed creeps outwards. */
  private drawBed(zone: Zone, images: GameObjects.Image[], alpha: number) {
    const still = this.options.motion === 'none'
    const t = zone.t + (still ? 0 : this.between)
    const reach = bedReach(this.world.run.skills[0])
    images.forEach((image, i) => {
      const { off, high, size } = bedSpot(i, reach)
      // Ticks since the edge of the bed got here
      const since = t - ((Math.abs(off) - BED.from) / (reach - BED.from)) * BED.creeps
      const open = clamp(since / 12, 0, 1)
      const grown = 1 - (1 - open) ** 3 + (still ? 0 : Math.sin(open * Math.PI) * 0.25)
      const sway = still ? 0 : Math.sin(this.clock * 2.4 + i * 1.7)
      const scale = (size * grown) / 2
      // Over the edge of a ledge they grow out of its side, and on along the ground below
      const spot = crawl(this.world, zone.x, zone.y, off, true)
      const out = spot.hangs ? high * 0.5 * spot.way : 0
      if (i % 2 && !spot.hangs && grown > 0.05) {
        // The stalk bends with its flower
        const [root, tip, top] = [spot.x - (off / reach) * 16, spot.x + out + sway * 3, spot.y + high * grown]
        const lean = (off / reach) * 12
        for (const [wide, color] of [[4.4, 0x08080b], [2, 0x9dbb8f]] as const) {
          this.below.lineStyle(wide, color, alpha * 0.85)
          let [x, y] = [root, -spot.y]
          for (let n = 1; n <= 6; n++) {
            const k = n / 6
            const [toX, toY] = [root + (tip - root) * k * k + Math.sin(k * Math.PI) * lean, -spot.y - (top - spot.y) * k]
            this.below.lineBetween(x, y, toX, toY)
            ;[x, y] = [toX, toY]
          }
        }
      }
      image.setAlpha(alpha * 0.8).setPosition(spot.x + out + sway * 3, -spot.y - (spot.hangs ? 0 : high * grown)).setScale(scale, scale * 0.72).setRotation(sway * 0.12 + (off / reach) * 0.5)
      if (open > 0 && !(i % 2 && !spot.hangs)) (i % 3 ? this.below : this.lines).lineStyle(3, 0x5c7a52, alpha * 0.7).lineBetween(spot.x, 2 - spot.y, image.x, image.y)
      // The edge throws up petals as it creeps on
      if (open > 0 && open < 0.4 && Math.random() < 0.3 * this.density) this.fx.add({ key: 'petal', x: image.x, y: image.y, life: 0.7, from: 0.8, to: 0.3, vx: Math.sign(off) * 90, vy: -170, gravity: 420, spin: 6, rotate: i })
    })
  }

  private dressZone({ kind, x, y }: Zone): GameObjects.Image[] {
    switch (kind) {
      // Drawn in signs.ts, and the ring in garden.ts
      case 'tide':
      case 'haven':
      case 'wreath':
        return []
      case 'garden':
        return [this.add.image(x, 6 - y, 'px-garden').setDepth(3.8)]
      case 'pool':
        return [this.add.image(x, 5 - y, 'pool').setDepth(3.8)]
      case 'snare':
        return [this.add.image(x, 3 - y, 'snare').setDepth(6)]
      case 'smoke':
        return [0, 1, 2].map((i) => this.add.image(x + (i - 1) * 78, -y - 46 - (i % 2) * 26, 'smoke').setDepth(i === 1 ? 7 : 12))
      case 'bed':
        return Array.from({ length: LILIES }, (_, i) => this.add.image(x, 0, 'lily').setDepth(i % 2 || i % 3 ? 6 + i / 100 : 12).setTint(i % 4 === 2 ? 0xf6c3d6 : 0xffffff).setScale(0))
      case 'lily':
        return [this.add.image(x, -y - 165, 'lily').setDepth(6), ...[1, 2, 3, 4, 5].map(() => this.add.image(x, 0, 'petal').setDepth(12))]
    }
  }

  private follow(dt: number) {
    const camera = this.cameras.main
    const { player, stretch, phase, phaseT, plan } = this.world
    // Slowly closer while a boss makes its entrance, and back before the fight
    const lasts = plan.boss === 'shadow' ? SHADOW_INTRO : INTRO
    const watching = phase === 'intro' && phaseT > 14 && phaseT < lasts - 30
    // And while the sword is put away
    const waits = this.waiting()
    const nearer = this.options.motion !== 'full' ? 0 : watching ? 0.06 + 0.12 * (phaseT / lasts) : waits ? 0.05 + 0.15 * (waits.since / SHEATHING.lands) : 0
    this.close += (nearer - this.close) * (1 - Math.exp(-dt * (watching ? 1.8 : waits ? 3 : 6)))
    this.punch = this.options.motion === 'full' ? this.punch * Math.exp(-dt * 11) : 0
    camera.setZoom(this.zoom * (1 + this.punch + this.close))
    const [w, h] = [camera.width / camera.zoom, camera.height / camera.zoom]
    const { wide } = this.world.plan
    const [from, to] = [stretch * wide, (stretch + (phase === 'open' && this.world.plan.stretches.length > stretch + 1 ? 2 : 1)) * wide + (gateOpen(this.world) ? YARD : 0)]
    // Past the ends of the field too, so the player never stands at the edge of the screen or under the touch buttons
    const [before, after] = matchMedia('(hover: none) and (pointer: coarse)').matches ? [w * 0.26, w * 0.4] : [w * 0.16, w * 0.16]
    const left = from - before + w / 2
    const right = to + after - w / 2
    if (phase === 'fight')
      for (const edge of [from, to]) {
        // Where the field ends
        const near = 1 - clamp(Math.abs(player.x - edge) / 420, 0, 1)
        this.below.fillStyle(0xebe7df, 0.12 + near * 0.3)
        for (let y = -10; y > -330; y -= 26) this.below.fillRect(edge - 1.5, y - 14, 3, 14)
      }
    // Looks a little further ahead the faster the player goes, and turns round gently
    const lead = player.face * 42 + clamp(player.vx, -8, 8) * 11
    this.ahead += (lead - this.ahead) * (1 - Math.exp(-dt * 3.2))
    const at = this.spot(0, player.x, player.y)
    // Over to the boss while it is introduced, and back in time
    const boss = phase === 'intro' ? this.world.foes[0] : undefined
    // Towards him while he cuts, so his wings are seen whole
    const cutter = waits?.foe ?? (this.cutting && player.state !== 'sever' ? this.peerless() : undefined)
    const want = clamp(boss && watching ? boss.x - 40 : cutter ? at.x + (cutter.x - at.x) * 0.55 : at.x + this.ahead, left, Math.max(left, right))
    this.cameraX += (want - this.cameraX) * (1 - Math.exp(-dt * (phase === 'intro' ? 4.2 : cutter || waits ? 3 : 9)))
    // Up with a player who has climbed near the top of the view
    const top = h * GROUND_AT - 175
    this.lifted += (Math.max(0, -at.y - top) - this.lifted) * (1 - Math.exp(-dt * 6))
    this.shake = this.options.motion === 'full' ? Math.max(0, this.shake - dt * 28) : 0
    const x = this.cameraX + (Math.random() - 0.5) * this.shake
    const y = -(GROUND_AT - 0.5) * h - this.lifted + (Math.random() - 0.5) * this.shake
    camera.centerOn(x, y)
    const { sun } = hours[this.world.plan.mood]
    this.sun.setPosition(x + w * sun.x - (this.cameraX - STAGE / 2) * 0.03, y + h * sun.y)
    this.sky.setPosition(x, y).setDisplaySize(w + 40, h + 40)
    this.props.setPosition(x, 6).setSize(w + 4, PROPS.h).setTilePosition(this.cameraX - w / 2, 0)
    for (const [layer, speed, tall, rises] of [[this.far, 0.18, this.talls.far, 0.8], [this.near, 0.45, this.talls.near, 0.5]] as const)
      layer.setPosition(x, -this.lifted * rises).setSize(w + 4, tall).setTilePosition(this.cameraX * speed - w / 2 + 2048, LAYER.h - tall)
    this.meadow?.update(this.clock, dt, { x, w }, player.x, this.dry, this.options.motion === 'none')
    // Points to enemies out of view, which matters most on a narrow screen
    for (const foe of this.world.foes) {
      if (phase === 'intro') break
      const side = foe.x < x - w / 2 - 10 ? -1 : foe.x > x + w / 2 + 10 ? 1 : 0
      if (!side || !alive(foe)) continue
      const at = x + side * (w / 2 - 10)
      this.above.fillStyle(foe.seals !== null ? GOLD : foe.state === 'windup' ? 0xf0704f : 0xebe7df, foe.state === 'windup' || foe.seals !== null ? 1 : 0.55).fillTriangle(at, -foe.y - 50, at - side * 16, -foe.y - 62, at - side * 16, -foe.y - 38)
    }
    this.flash.setPosition(x, y).setSize(w + 20, h + 20)
    if (this.flash.alpha > 0) this.flash.alpha = Math.max(0, this.flash.alpha - dt * 2.4)
  }

  /** What happens around a boss as it comes on, and what is left of it afterwards. */
  private introduce(dt: number) {
    const { world: w, fx, options } = this
    const boss = w.plan.boss
    if (!boss) return
    const foe = w.foes.find((one) => one.boss)
    const peerless = boss === 'shadow'
    if (peerless) {
      const t = w.phase === 'intro' ? w.phaseT : SHADOW_INTRO
      const [dry, open] = [clamp((t - 46) / 100, 0, 1), foe && w.phase === 'intro' && t >= 150 && t < SHADOW_INTRO - 44 ? 1 : 0]
      this.dry += (dry - this.dry) * (1 - Math.exp(-dt * 9))
      // From his second phase on they stay out, but for the moment in which they are in his sword
      const spent = foe && foe.phase === 2 && foe.moves[foe.move]?.kind === 'rift' && ((foe.state === 'windup' && foe.t > RIFT_WINDS * RIFT_POURS[1]) || foe.state === 'strike')
      const kept = spent ? 0 : foe && alive(foe) && foe.phase > 0 && (foe.state !== 'rise' || foe.t > 60) ? 1 : foe && foe.state === 'rise' ? 0.8 : open
      // All of it is in the sword by then. After the cut they run out of his back again, slowly
      if (spent) [this.wings, this.regrows] = [0, true]
      else if (this.regrows && kept === 1) {
        this.wings = Math.min(1, this.wings + dt / REGROWS)
        this.regrows = this.wings < 1
      } else this.wings += (kept - this.wings) * (1 - Math.exp(-dt * (kept > this.wings ? 7 : 3)))
      if (options.motion === 'none') [this.dry, this.wings] = [dry, kept]
    }
    if (w.phase !== 'intro' || !foe) {
      this.introAt = 0
      return
    }
    const [from, now] = [this.introAt, w.phaseT]
    this.introAt = now
    const passes = (at: number) => from < at && now >= at
    // Each peaks with the last thing that happens on the way in
    if (passes(1) && !options.sound.playFile(peerless ? 'shadow-intro' : 'boss-intro', 1, Math.max(1.2, beats[boss].at(-1)! * TICK))) options.sound.playFile('boss')
    if (peerless && passes(beats.shadow[0]! - 28)) options.sound.playFile('shadow-butterfly', 1, 28 * TICK)
    if (options.motion === 'none') return
    const view = this.cameras.main.worldView
    const { x } = foe
    const night = (alpha: number) => this.lines.fillStyle(0x08080b, alpha).fillRect(view.x - 20, view.y - 20, view.width + 40, view.height + 40)
    const land = (strength: number) => {
      const { dx } = this.coming(foe)
      this.jolt(strength)
      for (const way of [-1, 1]) for (let i = 0; i < 3; i++) fx.add({ key: 'dust', x: x + dx + way * (30 + i * 46), y: -8, life: 0.6, from: 0.2, to: 0.6, vx: way * 150, fade: 0.1, depth: 12 })
    }
    const beat = beats[boss].some(passes)
    switch (boss) {
      case 'lantern': {
        // Dark, until his light is lit
        const lit = clamp((now - 66) / 30, 0, 1)
        night(0.86 * (1 - lit))
        const light = { x: this.bossTip.x, y: this.bossTip.y + 26 * foe.type.size }
        if (now > 52 && now < 110) fx.add({ key: 'flame', ...light, life: 0, from: 0.3 + lit * 0.5 + Math.sin(this.clock * 21) * 0.05, fade: 1, depth: 14 })
        if (beat) for (const size of [1.6, 3]) fx.add({ key: 'halo', ...light, life: 0.8, from: 0.2, to: size, tint: 0xffc766, fade: 0.2 })
        // Embers follow it up
        if (now > 72 && now < 170 && Math.random() < 0.5 * this.density) fx.add({ ...this.flame(), x: light.x + (Math.random() - 0.5) * 22, y: light.y, life: 0.9, from: 0.2, to: 0.04, vx: (Math.random() - 0.5) * 50, vy: -70 - Math.random() * 50, depth: 14 })
        break
      }
      case 'reed':
        if (beat) {
          this.jolt(9)
          for (let i = 0; i < 6; i++) fx.add({ key: 'streak', x: x + 60 - i * 40, y: -28 - (i % 4) * 22, life: 0.35, from: 2.6, to: 1, wide: 1.8, fade: 0.2, depth: 12 })
        }
        // Dug in after the first pass, and a ring of dust from the turns
        if (now > 58 && now < 70) fx.add({ key: 'dust', x: x + this.coming(foe).dx - 20, y: -8, life: 0.5, from: 0.1, to: 0.34, vx: 90, vy: -20, fade: 0.1 })
        if (now > 86 && now < 110 && Math.floor(now) !== Math.floor(from) && Math.floor(now) % 4 === 0) for (const way of [-1, 1]) fx.add({ key: 'dust', x: x + way * 20, y: -6, life: 0.6, from: 0.06, to: 0.24, vx: way * 190, fade: 0.1, depth: 9 })
        break
      case 'bell':
        if (beat) {
          land(24)
          for (const [i, size] of [0.8, 1.8, 3].entries()) fx.add({ key: 'halo', x, y: -70, life: 0.9, from: 0.2, to: size, delay: i * 0.16, tint: 0xc9a95e, fade: 0.3 })
        }
        if (passes(140)) {
          this.jolt(12)
          for (const [i, size] of [0.9, 1.9, 3.2].entries()) fx.add({ key: 'halo', x: this.bossTip.x, y: this.bossTip.y, life: 1, from: 0.1, to: size, delay: i * 0.14, tint: 0xe2c67c, fade: 0.3 })
        }
        break
      case 'abbot':
        if (now > 26 && now < 72)
          for (let i = 0; i < 7; i++) {
            const k = clamp((now - 26) / 46, 0, 1)
            const a = i * 0.9 + k * 4
            fx.add({ key: 'wisp', x: x + Math.cos(a) * 300 * (1 - k), y: -80 - Math.sin(a) * 150 * (1 - k), life: 0, from: 0.8, alpha: Math.min(1, k * 4), fade: 1, rotate: a + 2, depth: 12 })
          }
        if (beat) {
          fx.add({ key: 'halo', x, y: -70, life: 0.8, from: 0.2, to: 2.2, tint: 0x9fd3cc, fade: 0.2 })
          this.scatter('drop', 16, x, -60, 420, 1, 0.8, 700)
          this.jolt(12)
        }
        if (passes(134)) {
          // The foot of the staff on the bottom of the lake
          this.jolt(14)
          for (const [i, size] of [1.2, 2.2, 3.4].entries()) fx.add({ key: 'halo', x: x - 24, y: -2, life: 0.8, from: 0.2, to: size, tall: 0.22, delay: i * 0.12, tint: 0x9fd3cc, fade: 0.2, depth: 8 })
          this.scatter('drop', 20, x - 24, -8, 460, 1, 0.9, 760)
        }
        break
      case 'kite': {
        const { dx, dy } = this.coming(foe)
        // Hanging from strings that go up out of sight
        this.lines.lineStyle(1.6, 0xebe7df, 0.6 * clamp((140 - now) / 26, 0, 1))
        for (const i of [-1, 0, 1]) this.lines.lineBetween(x + dx + i * 22, -dy - 96, x + dx * 0.3 + i * 90, view.y - 20)
        if (beat) land(8)
        if (passes(136)) for (let i = 0; i < 5; i++) fx.add({ key: 'streak', x: x - 30, y: -80, life: 0.45, from: 0.6, to: 1.6, vx: foe.face * (260 + i * 30), vy: (i - 2) * 90, rotate: Math.atan2((i - 2) * 90, foe.face * 260), tint: 0xa9c0cc, fade: 0.2 })
        break
      }
      case 'mask':
        if (beat) {
          const { dx } = this.coming(foe)
          fx.add({ key: 'dust', x: x + dx, y: -50, life: 0.5, from: 0.3, to: 0.9, fade: 0.1 })
          fx.add({ key: 'mark', x: x + dx, y: -60, life: 0.25, from: 3, to: 0.4, rotate: 0.4, spin: 3 })
        }
        // Three wooden clappers: up, down, and look
        if (passes(125)) land(12)
        if (passes(108) || passes(125)) fx.add({ key: 'halo', x, y: -80, life: 0.5, from: 0.3, to: 1.7, tint: 0xd9694a, fade: 0.2 })
        break
      case 'gate':
        if (beat) land(15)
        if (passes(124)) {
          // Shut
          land(26)
          this.scatter('rock', 14, x - 60, -20, 420, 0.4, 0.9, 900)
          fx.add({ key: 'halo', x: x - 50, y: 0, life: 0.7, from: 0.3, to: 3, tall: 0.2, tint: 0xc2b79c, fade: 0.2, depth: 8 })
        }
        break
      case 'shadow':
        // Petals blow away from him while the field dries up
        if (now > 44 && now < 156 && Math.random() < 0.5 * this.density) fx.add({ key: 'ink', x: x + (Math.random() - 0.5) * 700, y: -10 - Math.random() * 40, life: 1.1, from: 0.3, to: 0.1, vx: (Math.random() - 0.5) * 120, vy: -60 - Math.random() * 90, spin: 4 })
        night(0.34 * clamp((now - 60) / 80, 0, 1) * clamp((SHADOW_INTRO - now) / 40, 0, 1))
        if (beat) {
          // The great wings, all at once
          this.jolt(26)
          this.punch = 0.06
          if (options.motion === 'full') this.flash.setAlpha(0.5)
          this.scatter('ink', 44, x, -90, 760, 1.1, 1.5, 180)
          for (const size of [2, 4.4]) fx.add({ key: 'halo', x, y: -90, life: 0.9, from: 0.3, to: size, tint: 0xb096e6, fade: 0.2 })
        }
        if (passes(294)) {
          this.jolt(10)
          for (const size of [0.9, 1.8]) fx.add({ key: 'halo', x: x + foe.face * 50, y: -72, life: 0.6, from: 0.1, to: size, tint: 0xb096e6, fade: 0.2 })
        }
        if (passes(SHADOW_INTRO - 44))
          // They come apart into small ones that fly off
          for (let i = 0; i < Math.round(26 * (0.3 + this.density * 0.7)); i++) {
            const a = -Math.PI * ((i + 0.5) / 26)
            fx.add({ key: 'px-flit', x: x + Math.cos(a) * 190, y: -90 + Math.sin(a) * 170, life: 1.2 + (i % 4) * 0.2, from: 0.75, to: 0.4, wide: 0.55 + (i % 3) * 0.2, vx: Math.cos(a) * 230, vy: Math.sin(a) * 190 - 40, spin: (i % 3) - 1, fade: 0.5, depth: 12 })
          }
    }
  }

  private peerless() {
    return this.world.foes.find(({ id }) => id === 'shadow')
  }

  /** The Peerless One's wings, and his blade while it floats. */
  private drawPeerless(foe: Foe, x: number, y: number) {
    const clock = this.options.motion === 'none' ? 0 : this.clock
    const still = this.world.phase === 'intro'
    const move = foe.moves[foe.move]
    const t0 = this.since(foe.key, `${foe.state}${foe.move}`, foe.t)
    const rift = rifting(foe) && foe.state !== 'recover'
    // Everything he has goes into them before the cut
    const grown = rift ? 1 - (1 - clamp(t0 / 34, 0, 1)) ** 2 : 0
    this.riftAura.clear()
    const wings = { x, y: y - 74, open: this.wings, size: still ? 0.84 : 0.5 + grown * 0.2, alpha: still ? Math.min(1, this.wings * 2) : (0.72 + 0.28 * grown) * Math.min(1, this.wings * 3), clock, depth: still || rift ? 8.2 : 5.2 }
    if (this.wings > 0.02 && !rift) this.spread.his.draw(wings)
    if (rift && move && this.world.phase === 'fight') this.drawRiftOf(wings, foe, x, y, foe.state === 'windup' ? t0 / RIFT_WINDS : 2)
    if (foe.state === 'windup' && move?.kind === 'coil') this.drawCoiling(x, y, clamp(t0 / (move.windup * haste(this.world, foe)), 0, 1))
    // It comes down out of the sky when he lifts a hand for it, and stops before it touches the ground
    const t = still && this.options.motion !== 'none' ? this.world.phaseT + this.between : Infinity
    if (t < 262) return
    drawFloating(this.fx, foe, this.since(foe.key, `${foe.state}${foe.move}`, foe.t), x, y - 460 * (1 - clamp((t - 262) / 32, 0, 1)) ** 2, clock, risesFor(foe))
  }

  /** The wings run into his sword, and the line along which he will cut shows itself. */
  private drawRiftOf(wings: Wings, foe: Foe, x: number, y: number, k: number) {
    const still = this.options.motion === 'none'
    // Into the sword with it, and off it again with the cut
    const poured = clamp((k - RIFT_POURS[0]) / (RIFT_POURS[1] - RIFT_POURS[0]), 0, 1)
    const pressed = poured * (1 - clamp(((k - 1) * RIFT_WINDS) / SHEDS, 0, 1))
    const folding = k < RIFT_POURS[1]
    const point = this.bossPosed && bladeOf(foeLooks.armed.look, this.bossPosed)
    // They hang in the air until there is a sword to take them
    if (!point && this.wings > 0.02) this.spread.his.draw(wings)
    if (point) {
      const size = foe.type.size
      const put = (n: number, off: number) => {
        const { x: px, y: py, half } = point(n, off)
        return { x: x + px * size * foe.face, y: y + py * size, half: half * size }
      }
      const at: BladePoint = (n, off = 0) => {
        const [a, b] = [put(n - 0.02, 0), put(n + 0.02, 0)]
        const long = Math.hypot(b.x - a.x, b.y - a.y) || 1
        return { ...put(n, off), on: [(b.x - a.x) / long, (b.y - a.y) / long] }
      }
      if (this.wings > 0.02) this.spread.his.draw({ ...wings, poured: { k: poured, at } })
      if (k >= RIFT_POURS[1] - 0.03 && k < 1) this.imbue(at, (k - RIFT_POURS[1] + 0.03) / (1.03 - RIFT_POURS[1]))
      if (pressed > 0) this.coatSword(at, pressed, still ? 0 : this.clock, !folding && k < 1, this.riftAura)
      if (!still) this.shed(at, (k - 1) * RIFT_WINDS, foe.face)
      if (!still && pressed > 0 && folding) for (let i = 0; i < 1 + Math.round(3 * this.density); i++) this.pour(at, x, y - 80, 300 * (1 - pressed * 0.6))
    }
    if (k >= 1) return
    const [fromX, fromY, toX, toY] = riftLine(this.cameras.main.worldView)
    const seen = clamp((k - 0.2) / 0.8, 0, 1)
    this.above.lineStyle(1.2 + seen * 1.2, 0x08080b, 0.15 + seen * 0.5).lineBetween(fromX, fromY, fromX + (toX - fromX) * seen, fromY + (toY - fromY) * seen)
  }

  /** The centipede winds around him, tighter and tighter, until it lets go as a slash each way. */
  private drawCoiling(x: number, y: number, k: number) {
    const far = 150 * (1 - k ** 1.6) + 40
    const count = 26
    const turn = this.options.motion === 'none' ? 0 : k * 7.5
    for (let i = count - 1; i >= 0; i--) {
      const a = turn - i * (0.2 + 0.1 * k)
      const out = far * (1 + i * 0.012)
      const [px, py] = [Math.cos(a) * out, Math.sin(a) * out * 0.34 + (i / count - 0.5) * 44 * k]
      this.fx.add({ key: i ? 'px-segment' : 'px-head', x: x + px, y: y - 62 + py, life: 0, from: 1.1 - i * 0.014, alpha: Math.min(1, k * 8), fade: 1, rotate: Math.atan2(Math.cos(a) * 0.34, -Math.sin(a)), depth: Math.sin(a) > 0 ? 12.5 : 8.4 })
    }
  }

  /** Ties whoever keeps a boss from being hurt to it, so it's clear what has to go first. */
  private drawLink(foe: Foe, x: number, y: number) {
    const boss = this.world.foes.find((other) => other.key === foe.seals)
    if (!boss) return
    const [fromX, fromY, toX, toY] = [x, y - tall(foe) * 0.7, boss.x, -boss.y - tall(boss) * 0.55]
    const g = this.lines
    g.lineStyle(2, 0xf0d35e, 0.35).lineBetween(fromX, fromY, toX, toY)
    const k = this.options.motion === 'none' ? 0.5 : (this.clock * 0.9 + foe.key * 0.3) % 1
    this.fx.add({ key: 'link', x: fromX + (toX - fromX) * k, y: fromY + (toY - fromY) * k, life: 0, from: 0.6, fade: 1, depth: 12, tint: 0xf0d35e })
    this.fx.add({ key: 'halo', x: toX, y: toY, life: 0, from: 0.62 * boss.type.size, alpha: 0.5, fade: 1, rotate: this.clock * 1.4, depth: 9.5, tint: 0xf0d35e })
  }

  private jolt(amount: number) {
    this.shake = Math.max(this.shake, amount)
  }

  /** What no blade can break glows from within, with a tail of light behind it. */
  private drawGrand(shot: Shot, x: number, y: number, angle: number) {
    const beat = this.options.motion === 'none' ? 0 : Math.sin(this.clock * 16 + shot.key) * 0.04
    this.fx.add({ key: 'halo', x, y, life: 0, from: 0.3 + beat, alpha: 0.75, fade: 1, tint: 0xe8603c, depth: 10.9 })
    this.fx.add({ key: 'streak', x: x - Math.cos(angle) * 34, y: y - Math.sin(angle) * 34, life: 0, from: 1, wide: 1.3, alpha: 0.7, fade: 1, rotate: angle, tint: 0xf2a15a, depth: 10.8 })
  }

  private number(x: number, y: number, amount: number, strong: boolean, tint?: number, size = strong ? 1.1 : 0.8) {
    const digits = String(amount)
    const drift = (Math.random() - 0.5) * 60
    for (const [i, digit] of [...digits].entries())
      this.fx.add({ key: `digit${digit}`, x: x + (i - (digits.length - 1) / 2) * 15 * size, y: y - 20, life: 0.6, from: size * 1.3, to: size, vy: -110, vx: drift, gravity: 240, depth: 15, tint })
  }

  /** Black ink spreads under the feet and goes up all around. */
  private inkRise(x: number, y: number, delay: number) {
    const floor = -floorAt(this.world, x, y)
    this.fx.add({ key: 'gloom', x, y: floor + 3, life: 1.2, delay, from: 0.2, to: 1.7, tall: 0.2, fade: 0.5, depth: 5.7 })
    for (let i = 0; i < 22; i++) this.fx.add({ key: 'blot', x: x + (i / 21 - 0.5) * 230, y: floor, life: 0.8 + (i % 4) * 0.15, delay: delay + (i % 5) * 0.03, from: 0.7 - Math.abs(i / 21 - 0.5), to: 0.12, tall: 1.5, vy: -260 + Math.abs(i / 21 - 0.5) * 260 - (i % 3) * 60, gravity: 90, fade: 0.5, depth: i % 3 ? 9.3 : 12.3 })
  }

  private scatter(key: string, count: number, x: number, y: number, speed: number, size: number, life = 0.6, gravity = 500) {
    for (let i = 0; i < Math.round(count * this.density); i++) {
      const a = Math.random() * Math.PI * 2
      const v = speed * (0.4 + Math.random() * 0.6)
      this.fx.add({ key, x, y, life: life * (0.6 + Math.random() * 0.4), from: size * (0.6 + Math.random() * 0.6), to: size * 0.2, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.4, gravity, spin: (Math.random() - 0.5) * 12, rotate: a })
    }
  }

  private feel(foe: Foe) {
    let felt = this.felt.get(foe.key)
    if (!felt) this.felt.set(foe.key, (felt = { jar: 0, flash: 0, bar: foe.hp, sum: 0, told: -1, tolled: -1, heavy: 0, seep: true, stance: { x: foe.x, speed: 0, walks: false } }))
    return felt
  }

  /** Where the number of an enemy stands: over its head and whatever is shown there, or beside the head of a boss. */
  private toll(foe: Foe) {
    const image = this.foeImages.get(foe.key)
    const [x, y] = image ? [image.x, image.y] : [foe.x, -foe.y]
    return { x: foe.boss ? x - foe.face * 66 : x, y: y - (foe.state === 'dead' ? 70 : tall(foe)) - (foe.boss ? 8 : 40) }
  }

  /** Lets go of what an enemy's hits have added up to. The next one starts a new number. */
  private tell(foe: Foe, felt: Felt) {
    if (felt.sum > 0) {
      const { x, y } = this.toll(foe)
      this.number(x, y + 20, felt.sum, felt.heavy > 0.9, felt.seep ? 0xd9cfc0 : undefined, tollSize(felt))
    }
    Object.assign(felt, { sum: 0, heavy: 0, seep: true })
  }

  /** One number for each enemy. It goes on adding up while the hits come within a second of each other. */
  private drawTolls() {
    // Out of sight with everything else while someone cuts, until the cut takes effect
    const { player: p } = this.world
    const hidden = this.cutting && (p.state === 'sever' ? p.t < ECLOSION.lands : this.peerless()?.state === 'windup')
    for (const foe of this.world.foes) {
      const felt = this.felt.get(foe.key)
      if (!felt || felt.sum <= 0) continue
      if (hidden) {
        Object.assign(felt, { sum: 0, heavy: 0, seep: true })
        continue
      }
      if (this.clock - felt.told > (foe.state === 'dead' ? 0.35 : TALLIES)) {
        this.tell(foe, felt)
        continue
      }
      const { x, y } = this.toll(foe)
      // Jumps up a little with every hit
      const beat = this.options.motion === 'none' ? 0 : Math.max(0, 1 - (this.clock - felt.tolled) / 0.14)
      const size = tollSize(felt) * (1 + beat * (0.16 + felt.heavy * 0.22))
      const digits = String(felt.sum)
      for (const [i, digit] of [...digits].entries()) this.fx.add({ key: `digit${digit}`, x: x + (i - (digits.length - 1) / 2) * 17 * size, y: y - beat * 5, life: 0, from: size, fade: 1, depth: 15, tint: felt.seep ? 0xd9cfc0 : undefined })
    }
  }

  /** How a hit looks. Damage that ticks away by itself only counts up, so it never buries the fight. Every hit adds to the enemy's number. Says whether it was a blow. */
  private landed({ x, y, amount, strong, key, way, slash }: Extract<GameEvent, { type: 'hit' }>) {
    const foe = this.world.foes.find((one) => one.key === key)
    if (!foe) return false
    const felt = this.feel(foe)
    if (this.clock - felt.told > TALLIES) this.tell(foe, felt)
    felt.sum += amount
    felt.told = this.clock
    if (way === 0) {
      if (this.clock - felt.tolled > 0.3) felt.tolled = this.clock
      return false
    }
    // A flurry brings its own trails, and lands too fast for all of the rest
    const quick = this.rushing()
    felt.tolled = this.clock
    felt.heavy = Math.max(felt.heavy * 0.6, strong ? 1 : 0.45)
    felt.seep = false
    felt.flash = quick ? 0.025 : strong ? 0.1 : 0.065
    felt.jar = clamp(felt.jar + way * (strong ? 17 : 10) * (foe.boss ? 0.5 : 1), -22, 22)
    // One clean line through the enemy, a glint where it lands, and ink thrown off the far side
    if (slash && !quick) this.fx.add({ key: 'streak', x: x + way * 6, y: -y, life: strong ? 0.2 : 0.14, from: strong ? 1.9 : 1.4, to: strong ? 2.4 : 1.8, tall: strong ? 0.85 : 0.65, rotate: this.stabs() ? Math.atan2(-this.world.player.aimY, this.world.player.aimX) : way * (((key + this.world.combo) % 3) * 0.55 - 0.55), vx: way * 160, fade: 0.3, depth: 13.4 })
    this.fx.add({ key: 'mark', x, y: -y, life: strong && !quick ? 0.18 : 0.12, from: quick ? 0.8 : strong ? 2 : 1.25, to: 0.3, rotate: 0.4 + (key % 3) * 0.3, depth: 13.5 })
    this.scatter('ink', strong ? 6 : 3, x + way * 12, -y, 300, 0.42, 0.45)
    this.sparks(x, -y, quick ? 2 : strong ? 8 : 4, strong ? 640 : 430)
    return true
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
    const { player: p, kit } = this.world
    if (p.state === 'cast') {
      const { windup } = castTimes(this.world.run, kit, p.step as 0 | 1 | 2)
      if (p.t < windup && (!this.drawing || p.t < this.drawing.t)) {
        const file = castFile(this.world, p.step as 0 | 1 | 2)
        this.drawing = { t: p.t, file: sound.playFile(file, 1, (windup - p.t) * TICK + (lands[file] ?? 0)) ? file : null }
      } else if (this.drawing) this.drawing.t = p.t
    } else if (this.drawing) {
      // Struck before it took effect, so it isn't heard either
      if (this.drawing.file) sound.silence(this.drawing.file)
      this.drawing = null
    }
    const left = p.darts * TICK
    if (left > 0 && left <= moments.feathers! && !this.closing) this.closing = sound.playFile('feathers', 1, left)
  }

  private show(event: GameEvent) {
    const { fx, options } = this
    const { sound } = options
    switch (event.type) {
      case 'slash': {
        const { x, y, face, reach, step: which } = event
        this.smear(event)
        if (event.aim !== 'side') {
          if (event.aim === 'low' && this.density > 0) for (const way of [-1, 1]) fx.add({ key: 'dust', x: x + way * 40, y: -y - 5, life: 0.3, from: 0.08, to: 0.24, tall: 0.6, alpha: 0.5, vx: way * 130, fade: 0, depth: 9 })
          sound.playFile(`slash-${event.aim === 'low' ? 3 : 1}`)
          break
        }
        if (which === 2) for (let i = 0; i < Math.round(3 * this.density); i++) fx.add({ key: 'dust', x: x + face * (30 + i * 26), y: -y - 5, life: 0.35, from: 0.08, to: 0.26, tall: 0.6, alpha: 0.5, vx: face * (120 - i * 20), fade: 0, delay: 0.03 * i, depth: 9 })
        if (this.world.player.wind > 0) this.scatter('feather', 4, x + face * Math.min(50, reach * 0.5), -y - 48, 200, 0.7, 0.7, 180)
        // The third slash of a combo is the heavy one
        sound.playFile(`slash-${[1, 3, 2, 1, 3, 2][which]}`)
        break
      }
      case 'charge': {
        this.housed = false
        this.gather()
        break
      }
      case 'charged':
        fx.add({ key: 'halo', x: event.x, y: -event.y - 46, life: 0.32, from: 0.55, to: 0.1, fade: 0.6 })
        fx.add({ key: 'mark', x: event.x + this.world.player.face * 20, y: -event.y - 46, life: 0.24, from: 1.3, to: 0.4, rotate: 0.4, spin: 3 })
        this.jolt(3)
        // A click of the guard, but Koyoi's sword was never put away
        if (this.world.run.blade !== 'koyoi') sound.playFile('charge-full')
        break
      case 'draw':
        this.drawnCut(event)
        break
      case 'cut':
        this.flurried(event)
        break
      case 'hit': {
        if (!this.landed(event)) break
        const strong = event.strong && !this.rushing()
        if (strong) {
          fx.add({ key: 'ring', x: event.x, y: -event.y, life: 0.22, from: 0.12, to: 0.5, alpha: 0.8, fade: 0.2 })
          this.punch = Math.max(this.punch, 0.026)
          this.jolt(9)
        } else if (event.slash) this.jolt(3.5)
        if (event.slash && this.world.player.state === 'draw') {
          const { blade } = this.world.run
          const force = 0.65 + this.world.player.force * 0.35
          // Two takes by turns, so a flurry isn't one sound over and over, and the last cut the loudest
          if (blade === 'koyoi') {
            this.bites = !this.bites
            const file = strong ? 'charge-flesh-3' : this.bites ? 'charge-flesh' : 'charge-flesh-2'
            sound.playFile(file, strong ? force : force * 0.6)
          } else sound.playFile('charge-slice', force)
        } else sound.playFile('hit')
        break
      }
      case 'hurt':
        this.number(event.x, -event.y - 40, event.amount, true, 0xff8f80)
        this.scatter('ink', 8, event.x, -event.y, 300, 0.5)
        this.jolt(12)
        sound.playFile('hurt')
        break
      case 'heal':
        fx.add({ key: 'ring', x: event.x, y: -event.y + 44, life: 0.4, from: 0.2, to: 0.5, alpha: 0.8 })
        break
      case 'clang':
        fx.add({ key: 'mark', x: event.x, y: -event.y, life: 0.16, from: event.big ? 2.2 : 1.3, to: 0.4, rotate: 0.5 })
        this.sparks(event.x, -event.y, event.big ? 9 : 5, 380)
        this.jolt(event.big ? 8 : 3)
        sound.playFile('shield-clang')
        break
      case 'strike': {
        const foe = this.world.foes.find(({ key }) => key === event.key)
        const kind = foe?.moves[foe.move]?.kind
        if (foe && kind === 'cut') this.foeSmear(foe)
        if (!foe || !kind || (foe.id === 'shadow' && powers[kind])) break
        const file = voices[kind]
        if (file) sound.playFile(file, foe.boss ? 1 : 0.7)
        break
      }
      case 'sprint':
        for (const i of [0, 1]) fx.add({ key: 'dust', x: event.x - this.world.player.face * i * 18, y: -event.y - 6, life: 0.35, from: 0.1, to: 0.34, tall: 0.6, alpha: 0.5, vx: -this.world.player.face * 90, fade: 0, depth: 9 })
        sound.playFile('sprint')
        break
      case 'launch':
        if (this.world.player.step === 1 && !this.aloft) {
          // The feet stay where they are, and only push off a little
          if (this.density > 0) for (const way of [-1, 1]) fx.add({ key: 'dust', x: event.x + way * 14, y: -event.y - 5, life: 0.26, from: 0.05, to: 0.16, tall: 0.6, alpha: 0.4, vx: way * 80, fade: 0, depth: 9 })
          this.spring = 0.07
          sound.playFile('slash-1')
          break
        }
        fx.add({ key: 'ring', x: event.x, y: -event.y, life: 0.24, from: 0.1, to: 0.46, tall: 0.3, depth: 9 })
        for (const way of [-1, 1]) fx.add({ key: 'dust', x: event.x + way * 12, y: -event.y - 5, life: 0.3, from: 0.06, to: 0.22, tall: 0.6, alpha: 0.5, vx: way * 110, fade: 0, depth: 9 })
        this.spring = 0.2
        sound.playFile('pogo')
        break
      case 'juggle': {
        const { x, n } = event
        const y = -event.y
        if (n === 0) {
          // Off the ground: the dust stays below, and lines run up past them
          fx.add({ key: 'ring', x, y: y + 34, life: 0.28, from: 0.12, to: 0.62, tall: 0.28, alpha: 0.9, fade: 0.2, depth: 9 })
          for (const way of [-1, 1]) fx.add({ key: 'dust', x: x + way * 16, y: y + 38, life: 0.4, from: 0.08, to: 0.34, tall: 0.6, alpha: 0.55, vx: way * 130, fade: 0, depth: 9 })
          for (let i = 0; i < Math.round(5 * this.density); i++) fx.add({ key: 'streak', x: x + (i - 2) * 13, y: y + 20 - (i % 2) * 26, life: 0.26, delay: i * 0.012, from: 1.2, to: 0.5, tall: 0.7, vy: -560, rotate: Math.PI / 2, alpha: 0.8, fade: 0.25, depth: 9.6 })
          this.jolt(5)
          sound.playFile('juggle-launch')
          break
        }
        // A push of air from below, a little brighter with every blow
        fx.add({ key: 'ring', x, y: y + 26, life: 0.2, from: 0.1, to: 0.34 + Math.min(n, 8) * 0.025, tall: 0.32, alpha: 0.45 + Math.min(n, 8) * 0.05, tint: toNumber(palettes[this.world.run.blade].accent), fade: 0.2, depth: 9.6 })
        break
      }
      case 'fell':
        for (const way of [-1, 1]) fx.add({ key: 'dust', x: event.x + way * 18, y: -event.y - 6, life: 0.45, from: 0.1, to: 0.3 + Math.min(event.n, 8) * 0.03, tall: 0.55, alpha: 0.6, vx: way * 150, fade: 0, depth: 10.5 })
        fx.add({ key: 'ring', x: event.x, y: -event.y - 2, life: 0.26, from: 0.1, to: 0.4 + Math.min(event.n, 8) * 0.04, tall: 0.22, alpha: 0.7, fade: 0.2, depth: 9 })
        this.jolt(3 + Math.min(event.n, 8) * 0.6)
        sound.playFile('juggle-fall', 0.6 + Math.min(event.n, 8) * 0.05)
        break
      case 'slide':
        this.spring = -0.12
        sound.playFile('sprint')
        break
      case 'leap':
        fx.add({ key: 'dust', x: event.x, y: -event.y - 5, life: 0.3, from: 0.06, to: 0.22, tall: 0.6, alpha: 0.4, fade: 0, depth: 8 })
        break
      case 'grown':
        this.grown++
        fx.add({ key: 'halo', x: event.x, y: -event.y - 46, life: 0.6, from: 0.2, to: 1.2, tint: 0xf0d35e, fade: 0.2 })
        for (let i = 0; i < Math.round(12 * this.density); i++) fx.add({ key: 'streak', x: event.x + ((i * 37) % 80) - 40, y: -event.y - ((i * 23) % 60), life: 0.6, from: 0.7, to: 0.2, vy: -190 - (i % 4) * 40, rotate: Math.PI / 2, delay: (i % 4) * 0.04, tint: 0xffe6a0 })
        sound.playFile('level-up')
        break
      case 'rank':
        fx.add({ key: 'ring', x: this.world.player.x, y: -this.world.player.y - 46, life: 0.4, from: 0.4, to: 0.9 + event.rank * 0.16, fade: 0.2 })
        sound.playFile(`rank-${'fedcba'[event.rank]}`)
        break
      case 'comboLost':
        this.lost++
        sound.playFile('combo-lost')
        break
      case 'ward':
      case 'block':
        fx.add({ key: 'ring', x: event.x, y: -event.y, life: 0.3, from: 0.25, to: 0.6 })
        sound.playFile(event.type)
        break
      case 'warn': {
        const foe = this.world.foes.find(({ key }) => key === event.key)
        const move = foe?.moves[foe.move]
        if (foe && move?.kind === 'rift') {
          this.foretold = true
          sound.playFile('shadow-eclosion', 1)
          sound.playAlone(RIFT_FILES.his.cut, 1, RIFT_WINDS * TICK)
          break
        }
        const file = foe?.id === 'shadow' && move ? powers[move.kind] : undefined
        if (!file || !sound.playFile(file, 1, move!.windup * TICK)) sound.playFile('warn')
        break
      }
      case 'jump':
      case 'dash':
        if (event.type === 'dash' && this.world.run.evo === 3) this.inked(event.x, event.y)
        if (event.type === 'jump') this.spring = event.big ? 0.2 : 0.15
        if (event.big) {
          // The air itself gives under the second jump
          for (const [i, size] of [0.62, 0.36].entries()) fx.add({ key: 'ring', x: event.x, y: -event.y - 2, life: 0.3, from: 0.08, to: size, tall: 0.26, alpha: 1 - i * 0.35, delay: i * 0.05, vy: 40, fade: 0.25, depth: 10.5 })
          for (const way of [-1, 1]) fx.add({ key: 'streak', x: event.x + way * 14, y: -event.y, life: 0.18, from: 0.55, to: 0.25, vx: way * 210, vy: 50, rotate: way * 0.2, fade: 0.2, depth: 10.5 })
          sound.playFile('jump-air')
          break
        }
        else if (this.density > 0) for (const high of [22, 48, 70]) fx.add({ key: 'streak', x: event.x - this.world.player.face * 20, y: -event.y - high, life: 0.24, from: 1.1, to: 0.7, wide: 1.8, alpha: 0.6, vx: -this.world.player.face * 160, fade: 0.2, depth: 9 })
        fx.add({ key: 'dust', x: event.x, y: -event.y - 6, life: 0.4, from: 0.1, to: 0.42, tall: 0.6, alpha: 0.5, fade: 0, depth: 9 })
        sound.playFile(event.type)
        break
      case 'blink':
        fx.add({ key: 'dust', x: event.x, y: -event.y, life: 0.5, from: 0.3, to: 0.9, fade: 0.1 })
        break
      case 'arrive':
        if (event.big && this.world.phase !== 'intro') {
          this.jolt(10)
          if (!sound.playFile('elite-arrive')) sound.playFile('boss')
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
        sound.playFile(event.big ? 'beaten-boss' : 'beaten')
        break
      case 'cast':
        // Its file covers what the technique sets off right away
        if (this.drawing?.file || sound.playFile(castFile(this.world, event.slot as 0 | 1 | 2))) this.voiced = this.clock + 0.3
        this.drawing = null
        break
      case 'realm':
        this.called = { name: this.world.kit.abilities[event.slot as 0 | 1 | 2].realm ?? '', until: this.clock + 1.5 }
        fx.add({ key: 'ring', x: event.x, y: -event.y, life: 0.45, from: 0.2, to: 1.5, spin: 3 })
        this.scatter('ink', 16, event.x, -event.y, 460, 0.7, 0.8)
        if (options.motion === 'full') this.flash.setAlpha(0.3)
        this.jolt(16)
        break
      case 'burst':
        this.burst(event)
    }
  }

  /** The trail of one of the player's slashes, as far as it really reaches. */
  private smear({ aim, step: which, face, reach }: Extract<GameEvent, { type: 'slash' }>) {
    const { run: { blade }, player } = this.world
    const sweep = sweepOf(aim, which, this.turn, blade, this.world.run.evo === 3)
    if (!sweep) {
      // A slam falls faster than the blade turns: long strokes above it instead
      for (const [i, off] of [-16, 4, 20].entries()) this.fx.add({ key: 'streak', x: this.stood.x + off, y: this.stood.y - 70 - (i % 2) * 20, life: 0.22, from: 1.6, to: 2.2, tall: 0.7, rotate: Math.PI / 2, vy: 320, fade: 0.2, depth: 10.4 })
      return
    }
    const plain = sample(this.look, sweep.track, sweep.from, sweep.to, 1)
    const far = aim === 'up' ? Math.max(...plain.map(({ y }) => -y - 52)) / (reach + 18) : Math.max(...plain.map(({ x }) => x)) / reach
    const size = clamp(1 / far, 0.8, 2.4)
    const whole = size === 1 ? plain : sample(this.look, sweep.track, sweep.from, sweep.to, size)
    // From the ground up, it starts at the ground
    // and goes as far ahead as it hits
    const wide = clamp(reach / Math.max(1, ...whole.map(({ x }) => x)), 1, 2.2)
    const edges = aim === 'up' && which === 1 ? whole.map((edge) => ({ ...edge, x: edge.x * wide, inX: edge.inX * wide, y: Math.min(edge.y, -4), inY: Math.min(edge.inY, -10) })) : whole
    const { round } = this
    const { accent, second } = palettes[blade]
    const heavy = aim === 'side' && (which === 2 || which === 5)
    const lasts = (sweep.to - sweep.from) * TICK
    const imbued = this.imbued()
    this.smears.add({ edges, sweep: lasts, linger: heavy ? 0.2 : 0.14, face, at: () => (this.round === round ? this.stood : null), shown: () => (this.round === round ? (this.since(0, this.doing(player), player.t) - sweep.from) * TICK : null), deep: heavy ? 0.95 : 0.8, ...this.dressed() })
    // What each blade sheds along the way, or what it is imbued with
    const own = imbued.sheds
    const burns = imbued.coat?.fire
    const shed = burns ? { key: burns === BLACK_FIRE ? 'emberBlack' : 'ember', size: 0.3, life: 0.5, gravity: -120, spin: 5, tinted: false } : own ? { ...sheds[blade], key: own.key, size: own.size, tinted: false } : sheds[blade]
    const count = Math.round((heavy ? 9 : 5) * this.density)
    for (let i = 0; i < count; i++) {
      const k = (i + 0.6) / count
      const n = Math.min(edges.length - 2, Math.floor(k * (edges.length - 1)))
      const [a, b] = [edges[n]!, edges[n + 1]!]
      const [dx, dy] = [(b.x - a.x) * face, b.y - a.y]
      const v = (120 + ((i * 53) % 90)) / (Math.hypot(dx, dy) || 1)
      this.fx.add({
        key: shed.key, x: this.stood.x + a.x * face, y: this.stood.y + a.y, delay: k * lasts, life: shed.life * (0.7 + ((i * 37) % 10) / 16), from: shed.size * (0.7 + ((i * 29) % 10) / 14), to: shed.size * 0.25,
        vx: dx * v, vy: dy * v, gravity: shed.gravity, rotate: i * 2.1, spin: shed.spin * (i % 2 ? 1 : -1), tint: shed.tinted ? toNumber(i % 2 ? accent : second) : own?.tints?.[i % own.tints.length], fade: 0.3, depth: 12.95,
      })
    }
  }

  /** The same for an enemy's blow. A thrust leaves a straight stroke instead. */
  private foeSmear(foe: Foe) {
    const move = foe.moves[foe.move]!
    const reach = move.reach ?? 110
    const dark = foe.id === 'shadow' || foe.id === 'shade'
    const inky = foe.id === 'shadow' ? STROKES[3]! : null
    const [color, core] = inky ? [inky.color, inky.core] : dark ? [0x8f78c4, 0xf4effc] : [0xd9694a, 0xfff1e2]
    const at = () => (foe.state === 'strike' || (foe.state === 'recover' && foe.t < 3) ? this.spot(foe.key, foe.x, foe.y) : null)
    const lasts = Math.max(5, move.active) * TICK
    const put = (edges: ReturnType<typeof sample>, deep = 0.75) => this.smears.add({ edges, sweep: lasts, linger: foe.boss ? 0.2 : 0.13, face: foe.face, at, shown: () => (foe.state === 'strike' ? (this.since(foe.key, `strike${foe.move}`, foe.t) / Math.max(1, move.active)) * lasts : null), color, core, deep, ...(foe.boss ? { made: 'brush' as const, rim: inky?.rim ?? 0x08080b } : {}) })
    if (foe.id === 'shadow' && foe.phase === 1) return put(floated(foe.move % 2 === 0, reach), 0.7)
    const { look, manner } = foe.boss ? this.guise(foe) : foeLooks[foe.id as keyof typeof foeLooks]
    const { hit } = foe.boss ? bossAct(foe.id, manner, foe.moves, foe.move, this.bossTurn) : actOf(manner, foe.moves, foe.move)
    const plain = sample(look, hit, 0, 1, 1)
    const [low, high] = [Math.min(...plain.map(({ y }) => y)), Math.max(...plain.map(({ y }) => y))]
    if (look.weapon === 'none') {
      // An open hand: the air itself is what strikes
      for (const [i, size] of [0.34, 0.5].entries()) this.fx.add({ key: 'halo', x: foe.x + foe.face * (60 + i * 34), y: -foe.y - 66 * foe.type.size, life: 0.26, from: size * 0.4, to: size * 1.5, wide: 0.45, delay: i * 0.04, vx: foe.face * 260, tint: 0xb096e6, fade: 0.2 })
      return
    }
    if (high - low < 46) {
      const y = -foe.y - 50 * foe.type.size
      for (const [i, off] of [0, -9, 8].entries()) this.fx.add({ key: 'streak', x: foe.x + foe.face * reach * (i ? 0.45 : 0.6), y: y + off, life: 0.2, from: i ? 1 : 1.7, to: i ? 0.6 : 1.2, wide: 1 + reach / 260, vx: foe.face * 200, flip: foe.face < 0, tint: i ? core : dark ? 0xb9a3ee : 0xffc2a6, fade: 0.3, depth: 12.9 })
      return
    }
    const grow = foe.type.size
    const size = clamp(reach / grow / Math.max(60, ...plain.map(({ x }) => x)), 0.9, 2.2)
    put(sample(look, hit, 0, 1, size, { grow }))
    if (look.weapon === 'twin') put(sample(look, hit, 0, 1, size, { grow, other: true }), 0.55)
  }

  /** Shows how far something reaches: a low, faint line of it runs outwards along the ground, or inwards. Only what is in view is drawn. */
  private roll(x: number, reach: number, key: 'haze' | 'streak', way = 1) {
    if (reach < 200) return
    const { x: left, width } = this.cameras.main.worldView
    for (let at = left + 40; at < left + width; at += 95) {
      const off = at - x
      if (Math.abs(off) > reach) continue
      const drift = Math.sign(off) * way * 110
      if (key === 'haze') this.fx.add({ key, x: at, y: -14, life: 0.8, delay: Math.abs(off) / 2600, from: 0.25, to: 0.6, vx: drift, tall: 0.6, alpha: 0.4, fade: 0.25, depth: 6.6 })
      else this.fx.add({ key, x: at, y: -10 - (Math.abs(at) % 3) * 9, life: 0.4, delay: Math.abs(off) / 4000, from: 0.9, to: 0.4, vx: drift * 3, tall: 0.6, alpha: 0.45, tint: 0xcc8ba6, fade: 0.3, depth: 6.6 })
    }
  }

  private burst({ kind, x, y, face, r, toX, toY, step = 1 }: Extract<GameEvent, { type: 'burst' }>) {
    const { fx, options } = this
    const up = -y
    const blow = (key: string, count: number, spread: number, size: number, life: number) => {
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + 0.3
        fx.add({ key, x: x + Math.cos(a) * spread * 0.3, y: up + Math.sin(a) * spread * 0.2, life: life * (0.8 + (i % 3) * 0.15), from: size * 0.3, to: size, vx: Math.cos(a) * spread, vy: Math.sin(a) * spread * 0.5, rotate: a, fade: 0.3 })
      }
    }
    // An arrow that froze in the air goes quietly
    if (kind === 'shatter' && r < 40) {
      for (let i = 0; i < 3; i++) fx.add({ key: 'shard', x: x + (i - 1) * 9, y: up, life: 0.4, from: 0.5, to: 0.25, vx: (i - 1) * 70, vy: -40, gravity: 800, spin: 6 - i * 4, alpha: 0.8, fade: 0.5 })
      return
    }
    const some = (count: number) => Math.max(2, Math.round(count * (0.4 + this.density * 0.6)))
    const own = kind === 'mimosa' ? 'bloom' : kind === 'flames' && this.world.run.realms.includes('tobimune-2-b') ? 'black-fire' : kind === 'shatter' || kind === 'feathers' ? kind : null
    const layered = (own === 'feathers' && this.closing) || (own !== null && options.sound.playFile(own, this.clock < this.voiced ? 0.5 : 1))
    if (own === 'feathers') this.closing = false
    if (kind === 'parry') options.sound.playFile(step > 1 ? `parry-${step}` : 'parry')
    else if (kind === 'swallow') options.sound.playFile('enten-aka-parry')
    else if (files[kind]) {
      const peerless = kind === 'rise' ? this.peerless() : undefined
      // As the blade leaves its sheath, as he takes hold of it, or as another boss is back on its feet
      const [file, wait] = peerless ? (peerless.phase === 1 ? (['shadow-draw', 0.8] as const) : (['shadow-grasp', 1.3] as const)) : ([files[kind]!, kind === 'rise' ? 1.2 : 0] as const)
      options.sound.playFile(file, 1, wait)
    } else if (!layered) {
      // The centipede wrapping around the player again is heard so that its slash lands with the one in the sound, once the last blow has let go
      if (kind === 'wreath') return void options.sound.playFile(wreathFile(this.world), 1, (WREATH.closes + this.world.hold) * TICK)
      const effect = effectOf(kind, r, this.world.kit)
      // A technique's own sound covers what it sets off right away
      if (effect && (this.clock >= this.voiced || setOf(effect[0]) !== 'techniques')) options.sound.playFile(...effect)
    }
    switch (kind) {
      case 'snap':
        // Both halves of it tumble away
        for (const way of [-1, 1]) fx.add({ key: 'splinter', x: x + way * 8, y: up, life: 0.5, from: 0.55, to: 0.4, vx: face * 170 + way * 110, vy: -230 - way * 50, gravity: 1100, rotate: way, spin: way * 14, fade: 0.6, depth: 13 })
        fx.add({ key: 'mark', x, y: up, life: 0.14, from: 1.2, to: 0.3, rotate: 0.5 })
        options.sound.playFile('arrow-snap')
        break
      case 'break':
        for (let i = 0; i < some(8); i++) {
          const a = (i / some(8)) * Math.PI * 2
          fx.add({ key: 'splinter', x, y: up, life: 0.6, from: 1, to: 0.6, vx: Math.cos(a) * 260 + face * 120, vy: Math.sin(a) * 260 - 160, gravity: 1000, rotate: a, spin: 8 - i * 2, fade: 0.6 })
        }
        fx.add({ key: 'mark', x, y: up, life: 0.2, from: 2.4, to: 0.5, rotate: 0.4 })
        this.jolt(10)
        break
      case 'seal':
        for (const [i, size] of [1.6, 1].entries()) fx.add({ key: 'halo', x, y: up, life: 0.6, from: size * 1.6, to: size * 0.6, delay: i * 0.1, tint: 0xf0d35e, fade: 0.5 })
        this.jolt(9)
        break
      case 'unseal':
        fx.add({ key: 'mark', x, y: up, life: 0.3, from: 4, to: 0.6, rotate: 0.4, spin: 2, tint: 0xffe6a0 })
        for (const size of [1.2, 2]) fx.add({ key: 'halo', x, y: up, life: 0.5, from: 0.4, to: size, tint: 0xf0d35e, fade: 0.2 })
        this.scatter('mark', 10, x, up, 420, 0.5, 0.6)
        this.jolt(16)
        break
      case 'rise':
        fx.add({ key: 'dust', x, y: up, life: 1, from: 0.4, to: 1.8, fade: 0.1, depth: 8 })
        for (const [i, size] of [1.4, 2.4].entries()) fx.add({ key: 'ring', x, y: up, life: 0.8, from: 0.3, to: size, delay: 0.3 + i * 0.2, fade: 0.2 })
        this.scatter('ink', 26, x, up, 520, 0.9, 1.1, 200)
        if (options.motion === 'full') this.flash.setAlpha(0.4)
        this.jolt(20)
        break
      case 'rally':
        for (const size of [1, 1.9]) fx.add({ key: 'halo', x, y: up, life: 0.6, from: 0.2, to: size, tint: 0xe2675c, fade: 0.2 })
        break
      case 'shock':
        fx.add({ key: 'ring', x, y: up, life: 0.25, from: 0.2, to: r / 118 })
        break
      case 'pull':
        if (toX === undefined || toY === undefined) break
        fx.add({ key: 'streak', x: (x + toX) / 2, y: up, life: 0.26, from: 1, wide: Math.abs(toX - x) / 72, tall: 0.9, tint: 0xe2c4a8, fade: 0.4 })
        break
      case 'swarm':
        fx.add({ key: 'halo', x, y: up, life: 0.35, from: 0.3, to: 1.2, tint: 0xb096e6, fade: 0.3 })
        this.jolt(7)
        break
      case 'harvest':
        fx.add({ key: 'streak', x, y: up - 60, life: 1, from: 1, wide: r / 36, tall: 1.4, tint: 0xb096e6, fade: 0.7 })
        this.jolt(8)
        break
      case 'bolt':
        this.bolts.add([x + (Math.random() - 0.5) * 150, up - 440], [x, up + 4], { width: 6.5, life: 0.34, bursts: 58, glare: this.glare() })
        fx.add({ key: 'ring', x, y: up + 4, life: 0.3, from: 0.08, to: 0.42, tall: 0.22, fade: 0.2, tint: this.glare() === DARK ? DARK.rim : BLUE.body, depth: 9 })
        // What is left of it crawls away over the ground
        for (const way of [-1, 1]) this.bolts.add([x + way * 8, up + 2], [x + way * (56 + Math.random() * 40), up - 6 - Math.random() * 26], { width: 2, life: 0.26, glare: this.glare() })
        this.jolt(8)
        break
      case 'rend':
        this.drawnAgain(x, y, face, r, (toX ?? x) - x, (toY ?? y) - y)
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
      case 'swallow':
        // It turns once around the blow and closes over it
        fx.add({ key: 'fishRed', x: x + face * 10, y: up, life: 0.32, from: 1.25, to: 0.6, rotate: face > 0 ? -0.9 : Math.PI + 0.9, spin: face * 7, fade: 0.55, depth: 12.5 })
        fx.add({ key: 'ring', x, y: up, life: 0.4, from: 0.95, to: 0.15, tint: 0xff6a50, fade: 0.6 })
        fx.add({ key: 'ring', x, y: up, life: 0.5, from: 0.2, to: r / 95, delay: 0.08, tint: 0xff8f80, fade: 0.2 })
        for (let i = 0; i < some(9); i++) {
          const a = -Math.PI / 2 + (i / 8 - 0.5) * 2.6
          fx.add({ key: 'drop', x, y: up, life: 0.5, from: 0.7, to: 0.3, vx: Math.cos(a) * 260, vy: Math.sin(a) * 300, gravity: 900, tint: 0xff6a50, fade: 0.5 })
        }
        this.jolt(6)
        break
      case 'aka':
        fx.add({ key: 'ring', x, y: up, life: 0.4, from: 0.3, to: 1 })
        break
      case 'lily':
        // With every slash while the black one is in bloom, so it stays small and behind everyone
        if (this.world.player.imbue > 0 && varied(this.world, 'koyoi', 0)) {
          fx.add({ key: 'lily', x, y: up, life: 0.3, from: 0.14, to: 0.46, spin: face * 1.6, alpha: 0.85, fade: 0.3, tint: BLACK, depth: 8.6 })
          for (let i = 0; i < some(5); i++) fx.add({ key: 'petal', x, y: up, life: 0.5, from: 0.8, to: 0.25, vx: Math.cos(i * 2.4) * 230, vy: Math.sin(i * 2.4) * 190 - 50, gravity: 260, spin: 5, rotate: i, tint: BLACK, fade: 0.4 })
          break
        }
        fx.add({ key: 'lily', x, y: up, life: 0.5, from: 0.3, to: r / 68, spin: face * 1.6, fade: 0.45 })
        this.scatter('petal', 10, x, up, 320, 0.9, 0.9, 260)
        break
      case 'smoke':
        fx.add({ key: 'puff', x, y: up - 20, life: 0.4, from: 0.5, to: 1.6, fade: 0.2 })
        this.scatter('puff', 6, x, up, 240, 0.3, 0.8, 100)
        break
      case 'haze':
        blow('haze', some(5), 130, 0.85, 0.75)
        this.roll(x, Math.min(r, 2400), 'haze')
        fx.add({ key: 'fan', x: x - face * 70, y: up, life: 0.35, from: 0.6, to: 0.9, rotate: face * 0.9, spin: face * 2 })
        break
      case 'dance':
        for (let i = 0; i < 3; i++) fx.add({ key: 'fan', x: x + (i - 1) * 60, y: up - 30 - (i % 2) * 30, life: 0.8, from: 0.5, to: 0.75, rotate: i * 2, spin: 9 })
        fx.add({ key: 'ring', x, y: up, life: 0.5, from: 1.6, to: 0.2 })
        // Everyone who hears it comes from this far
        this.roll(x, r, 'streak', -1)
        break
      case 'call': {
        const view = this.cameras.main.worldView
        for (let i = 0; i < some(9); i++) fx.add({ key: i % 3 ? 'cup' : 'fan', x: view.x + ((i + 0.5) / some(9)) * view.width, y: view.y - 20, life: 0.85, from: 0.9, vy: 360, gravity: 700, spin: 5 - i, delay: (i % 4) * 0.05, fade: 0.8 })
        this.roll(x, 2400, 'haze')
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
        fx.add({ ...this.flame(), x, y: up - 24, life: 0.35, from: 0.8, to: 1.5, fade: 0.2 })
        fx.add({ key: 'dust', x, y: up - 20, life: 0.5, from: 0.2, to: 0.6, fade: 0.1 })
        break
      case 'spark':
        if (toX === undefined || toY === undefined) break
        fx.add({ key: 'slash2', x: (x + toX) / 2, y: (up - toY) / 2, life: 0.18, from: 0.3, wide: 0.4, tall: Math.hypot(toX - x, toY - y) / 46, rotate: Math.atan2(-toY - up, toX - x) + Math.PI / 2 })
        break
      case 'blaze':
        for (let i = 0; i < some(6); i++) fx.add({ ...this.flame(), x: x + ((i / (some(6) - 1)) * 2 - 1) * r * 0.8, y: up - 8, life: 0.35 + (i % 3) * 0.06, from: 0.4, to: 0.1, vy: -90, fade: 0.4 })
        break
      case 'strew':
        for (const plume of this.world.player.plumes) {
          const life = 0.26
          fx.add({ key: 'plume', x, y: up, life, from: 0.3, to: 0.62, vx: (plume.x - x) / life, vy: (-plume.y - 46 - up) / life, rotate: plume.side, spin: 9 * plume.side, fade: 0.8, depth: 12 })
        }
        this.scatter('feather', 10, x, up, 240, 0.7, 0.8, 200)
        break
      case 'dart': {
        if (toX === undefined || toY === undefined) break
        const [dx, dy] = [toX - x, -toY - up]
        const [far, turn] = [Math.hypot(dx, dy), Math.atan2(dy, dx)]
        // One thin line, dark in its middle, and the feather it went for blown apart
        for (const [i, thin] of [0.75, 0.3].entries()) fx.add({ key: 'streak', x: x + dx / 2, y: up + dy / 2, life: 0.24 + i * 0.1, from: 1, wide: (far + 130) / 72, tall: thin, rotate: turn, tint: i ? undefined : toNumber(palettes.tobimune.accent), fade: 0.3, depth: 12.85 })
        if (options.motion !== 'none') for (let i = 0; i < 3; i++) this.trail(x + dx * (i / 3), up + 45 + dy * (i / 3), face, 0.3 + i * 0.1)
        this.scatter('feather', 6, toX, -toY, 230, 0.55, 0.8, 200)
        fx.add({ key: 'plume', x: toX, y: -toY, life: 0.3, from: 0.62, to: 0.3, vx: Math.cos(turn) * 260, vy: Math.sin(turn) * 260 - 60, rotate: turn, spin: 8, fade: 0.2, depth: 12 })
        this.jolt(5)
        break
      }
      case 'flames':
        for (let i = 0; i < some(12); i++) {
          const side = (i / (some(12) - 1) - 0.5) * 2
          fx.add({ ...this.flame(), x: x + side * 40, y: up - 20, life: 0.4 + (i % 3) * 0.08, from: 0.45, to: 0.1, vx: side * 150, vy: -130 + Math.abs(side) * 80, gravity: 160, fade: 0.4 })
        }
        this.jolt(4)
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
        fx.add({ key: 'lily', x, y: up, life: 0.9, from: 0.6, to: view.width / 130, spin: 0.8, alpha: 0.55, fade: 0.35, depth: 6 })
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
      case 'petals':
        if (step === 0) {
          // What wasn't needed here flies on to somebody else
          fx.add({ key: 'halo', x, y: up, life: 0.26, from: 0.5, to: 0.1, tint: 0xf0a3c2, fade: 0.5 })
          this.scatter('petal', 6, x, up, 240, 0.8, 0.5, 120)
          break
        }
        // The more there were, the larger
        fx.add({ key: 'mark', x, y: up, life: 0.2, from: 1.5 + step * 0.12, to: 0.4, rotate: 0.4, spin: 2, tint: 0xffd9e6 })
        fx.add({ key: 'halo', x, y: up, life: 0.3, from: 0.15, to: r / 130, tint: 0xf0a3c2, fade: 0.2 })
        this.scatter('petal', 6 + step * 2, x, up, 380, 0.95, 0.75, 260)
        this.jolt(3 + step)
        break
      case 'bloom':
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 + 0.3
          fx.add({ key: 'lily', x: x + Math.cos(a) * 14, y: up + Math.sin(a) * 18, life: 0.42, from: 0.16, to: 0.34, vx: Math.cos(a) * 170, vy: Math.sin(a) * 130, spin: i % 2 ? 2 : -2, rotate: a, fade: 0.35, depth: 12.4 })
        }
        fx.add({ key: 'halo', x, y: up, life: 0.34, from: 0.15, to: r / 125, tint: 0xf6c3d6, fade: 0.2 })
        this.scatter('petal', 9, x, up, 420, 0.95, 0.8, 240)
        this.jolt(5)
        break
      case 'union':
        for (const [i, tint] of [0xf0c93e, BLACK, 0xf0c93e].entries()) fx.add({ key: 'halo', x, y: up, life: 0.55, delay: i * 0.08, from: 0.15, to: 0.8 + i * 0.35, tint, fade: 0.2 })
        fx.add({ key: 'lily', x, y: up + 40, life: 0.7, from: 0.3, to: 1.1, tall: 0.4, tint: BLACK, fade: 0.4, depth: 6.8 })
        for (let i = 0; i < some(18); i++) {
          const a = (i / some(18)) * Math.PI * 2
          fx.add({ key: i % 3 ? 'petal' : 'puff', x, y: up, life: 0.8, from: i % 3 ? 0.9 : 0.2, to: 0.3, vx: Math.cos(a) * 260, vy: Math.sin(a) * 200 - 40, gravity: 160, spin: 5, rotate: a, tint: i % 3 ? (i % 2 ? BLACK : 0xf6d978) : undefined, fade: 0.4 })
        }
        this.jolt(10)
        break
      case 'shatter':
        fx.add({ key: 'mark', x, y: up, life: 0.22, from: 2.6, to: 0.5, rotate: 0.5, spin: 2 })
        fx.add({ key: 'halo', x, y: up, life: 0.3, from: 0.2, to: r / 118, tint: 0xcfe9f2 })
        for (let i = 0; i < some(9); i++) {
          const a = (i / some(9)) * Math.PI * 2 + 0.4
          const v = 260 + (i % 3) * 110
          fx.add({ key: 'shard', x: x + Math.cos(a) * 18, y: up + Math.sin(a) * 26, life: 0.55, from: 1.3 - (i % 3) * 0.25, to: 0.5, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, gravity: 900, rotate: a, spin: 9 - (i % 4) * 5, fade: 0.6 })
        }
        this.jolt(8)
        break
      case 'feathers':
        // The flock is off again, all the more of it if nobody got away
        for (let i = 0; i < some(r ? 18 : 9); i++) {
          const a = (i / some(r ? 18 : 9)) * Math.PI * 2
          fx.add({ key: 'plume', x: x + Math.cos(a) * 20, y: up + Math.sin(a) * 20, life: 0.45 + (i % 4) * 0.07, from: 0.4, to: 0.2, vx: Math.cos(a) * 330, vy: Math.sin(a) * 260 - 60, gravity: 220, rotate: a, spin: 7 - (i % 5) * 3, fade: 0.2, depth: 9 })
        }
        if (r) fx.add({ key: 'ring', x, y: up, life: 0.4, from: 0.2, to: 1.3, fade: 0.2 })
        this.jolt(r ? 12 : 6)
        break
      case 'mimosa':
        fx.add({ key: 'puff', x, y: up - 40, life: 0.5, from: 0.6, to: 4.4, spin: 0.6, alpha: 0.6, fade: 0.4, depth: 6.8 })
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
        fx.add({ key: 'halo', x, y: up, life: 0.5, from: 1.7, to: 0.3, tint: 0xffd27a })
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
        fx.add({ key: 'mark', x, y: up, life: 0.3, from: 2.6 + step * 0.5, to: 0.6, rotate: 0.4, spin: 2 })
        fx.add({ key: 'mark', x, y: up, life: 0.16, from: 1.6, to: 3 + step * 0.6, rotate: 1.2, tint: 0xffe6a0, fade: 0.1 })
        fx.add({ key: 'ring', x, y: up, life: 0.35, from: 0.2, to: r / 105 })
        // Sparks off the steel, more of them with every parry in a row
        for (let i = 0; i < some(6 + step * 4); i++) {
          const a = (i * 2.4) % (Math.PI * 2)
          const v = 330 + ((i * 53) % 260)
          fx.add({ key: 'streak', x, y: up, life: 0.26 + (i % 3) * 0.07, from: 0.75, to: 0.15, vx: Math.cos(a) * v, vy: Math.sin(a) * v, gravity: 500, rotate: a, tint: i % 3 ? 0xffd27a : 0xfff6dc, fade: 0.4 })
        }
        if (step === POISE.most) fx.add({ key: 'halo', x: this.world.player.x, y: -this.world.player.y - 46, life: 0.45, from: 0.3, to: 1.2, tint: 0xf0d35e, fade: 0.2 })
        this.punch = Math.max(this.punch, 0.012 * step)
        this.jolt(7 + step * 2)
        break
      case 'garden':
        // The ground opens outwards from the player
        for (const way of [-1, 1]) for (let i = 0; i < some(5); i++) fx.add({ key: i % 2 ? 'dust' : 'petal', x: x + way * i * (r / 6), y: up - 4, life: 0.5 + i * 0.05, from: i % 2 ? 0.08 : 0.5, to: i % 2 ? 0.26 : 0.9, vx: way * 120, vy: -90 - i * 18, gravity: 260, spin: way * 4, delay: i * 0.04, fade: 0.3, depth: 12 })
        fx.add({ key: 'halo', x, y: up, life: 0.5, from: 0.2, to: Math.min(3, r / 100), tall: 0.2, tint: 0xb096e6, fade: 0.2, depth: 5.5 })
        this.jolt(5 + this.world.run.evo * 2)
        break
      case 'wilt':
        for (let i = 0; i < some(8); i++) fx.add({ key: 'petal', x: x + (i / 7 - 0.5) * r * 1.6, y: up - 30 - (i % 3) * 14, life: 0.8, from: 0.6, to: 0.2, vy: 34, vx: (i % 2 ? 1 : -1) * 22, spin: 3, rotate: i, tint: 0x8f86a4, fade: 0.3, depth: 12 })
        break
      case 'life':
        // What an enemy leaves goes into the pool
        for (let i = 0; i < Math.round(3 * r); i++) {
          const from = { x: x + (i - 1) * 14, y: up - (i % 2) * 20 }
          fx.add({ key: 'mote', ...from, life: 0.5, from: 0.95, to: 0.4, vx: ((toX ?? x) - from.x) / 0.5, vy: (-(toY ?? y) - from.y) / 0.5, rotate: Math.atan2(-(toY ?? y) - from.y, (toX ?? x) - from.x), delay: i * 0.05, tint: i % 2 ? 0xe6cc66 : undefined, fade: 0.85, depth: 12.8 })
        }
        break
      case 'evolve': {
        // Everything leans in, then opens: larger with every stage
        const last = r === 3
        for (let i = 0; i < 14; i++) {
          const a = (i / 14) * Math.PI * 2
          fx.add({ key: 'mote', x: x + Math.cos(a) * 190, y: up + Math.sin(a) * 120, life: 0.34, from: 1, to: 0.3, vx: -Math.cos(a) * 520, vy: -Math.sin(a) * 330, rotate: a + Math.PI, fade: 0.9 })
          fx.add({ key: i % 3 ? 'petal' : 'dragonfly', x, y: up, life: 1, delay: 0.32, from: 0.5, to: 1 - (i % 3 ? 0 : 0.6), vx: Math.cos(a) * (210 + r * 50), vy: Math.sin(a) * (150 + r * 30), rotate: a, spin: i % 3 ? 5 : 0, tint: i % 3 ? (i % 2 ? 0xb096e6 : 0xe6cc66) : undefined, fade: 0.45 })
        }
        for (const i of [0, 1, 2].slice(0, r)) fx.add({ key: 'ring', x, y: up, life: 0.6, delay: 0.3 + i * 0.1, from: 0.2, to: 1.4 + i * 0.9 + r * 0.2, fade: 0.2 })
        if (last) this.inkRise(x, y, 0.32)
        if (r >= 2) this.inkArt()
        this.scatter('ink', some(12), x, up, 420, 0.7, 0.8)
        this.jolt(12 + r * 5)
        if (options.motion === 'full') this.flash.setAlpha(0.16 + r * 0.06)
        break
      }
      case 'wings':
        this.inkArt()
        options.sound.playFile('magatsumi-eclosion')
        // It has begun: from here on only the cut is heard
        options.sound.playAlone(RIFT_FILES.mine.cut, 1, ECLOSION.cuts * TICK)
        for (let i = 0; i < some(20); i++) {
          const a = -Math.PI * (0.08 + 0.84 * (i / some(20)))
          fx.add({ key: 'px-drop', x: x + Math.cos(a) * 14, y: up - 20, life: 0.5 + (i % 4) * 0.12, from: 0.8 - (i % 3) * 0.2, to: 0.1, vx: Math.cos(a) * (260 + (i % 5) * 60), vy: Math.sin(a) * (300 + (i % 4) * 80), gravity: 620, rotate: a, fade: 0.5, depth: 12.2 })
        }
        this.jolt(6)
        break
      case 'sever':
        this.severed(r === 0)
        break
      case 'slash':
        this.slashed(r === 0 ? RIFT_FILES.mine : RIFT_FILES.his)
        break
      case 'reborn':
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * Math.PI * 2
          fx.add({ key: i % 4 ? 'petal' : 'iris', x: x + Math.cos(a) * 24, y: up + Math.sin(a) * 14, life: 1.1, from: 0.4, to: 1, vx: Math.cos(a) * 270, vy: Math.sin(a) * 190 - 40, gravity: 120, spin: 3, rotate: a, tint: i % 2 && i % 4 ? 0xb096e6 : undefined, fade: 0.4 })
        }
        for (const i of [0, 1, 2]) fx.add({ key: 'halo', x, y: up, life: 0.7, delay: i * 0.12, from: 0.2, to: r / 90 + i * 0.6, tint: i % 2 ? 0xe6cc66 : 0xb096e6, fade: 0.2 })
        this.inkRise(x, y, 0)
        this.jolt(20)
        if (options.motion === 'full') this.flash.setAlpha(0.4)
        break
      case 'collapse':
        // It folds into one point, and out comes one round cut, as far up and down as to the sides
        for (let i = 0; i < 18; i++) {
          const a = (i / 18) * Math.PI * 2
          fx.add({ key: 'segment', x: x + Math.cos(a) * 30, y: up + Math.sin(a) * 16, life: 0.55, from: 1.4, to: 0.8, vx: Math.cos(a) * r * 2.4, vy: Math.sin(a) * r * 2.4, rotate: a, fade: 0.4, depth: 12.4 })
        }
        for (const [i, size] of [0.7, 1, 1.25].entries()) fx.add({ key: 'ring', x, y: up, life: 0.45 + i * 0.08, delay: i * 0.05, from: 0.15, to: (r / 105) * size, fade: 0.25, tint: i === 1 ? 0xffffff : undefined })
        // The cut itself: crescents side by side that open into a whole circle
        for (let i = 0; i < CUTS; i++) {
          const a = (i / CUTS) * Math.PI * 2
          fx.add({ key: 'slash2', x: x + Math.cos(a) * 40, y: up + Math.sin(a) * 40, life: 0.34, from: 0.45, to: r / 210, wide: 0.55, vx: Math.cos(a) * r * 2.2, vy: Math.sin(a) * r * 2.2, rotate: a, fade: 0.35, depth: 13 })
        }
        this.scatter('rock', some(9), x, 6 - footing(this.world), 380, 0.3, 0.8, 900)
        this.jolt(Math.min(28, r / 14))
        // Three in a row must not flicker, so only the large ones light up, and faintly
        if (options.motion === 'full' && r >= RUSH[0].slash.reach) this.flash.setAlpha(0.26)
        break
      case 'zap':
        for (const i of [0, 1]) {
          const [a, at] = [Math.random() * 6, up + (Math.random() - 0.5) * r]
          const far = 16 + Math.random() * 12
          this.bolts.add([x + (i ? 9 : -9) - Math.cos(a) * far, at - Math.sin(a) * far], [x + (i ? 9 : -9) + Math.cos(a) * far, at + Math.sin(a) * far], { width: 1.3, life: 0.15, glare: this.glare() })
        }
        break
      case 'sap':
        if (toX === undefined || toY === undefined) break
        for (let i = 0; i < some(3); i++) {
          const from = { x: x + (i - 1) * 16, y: up - (i % 2) * 18 }
          // A boss can drain too, whichever blade is held
          fx.add({ key: this.textures.exists('mote') ? 'mote' : 'drop', ...from, life: 0.45, from: 0.7, to: 0.35, vx: (toX - from.x) / 0.45, vy: (-toY - from.y) / 0.45, rotate: Math.atan2(-toY - from.y, toX - from.x), delay: i * 0.07, fade: 0.8 })
        }
        break
      case 'ice':
    }
  }
}

/** Bursts with a sound file of their own. */
const files: Partial<Record<Extract<GameEvent, { type: 'burst' }>['kind'], string>> = { break: 'shield-break', seal: 'seal-up', unseal: 'seal-break', rise: 'boss-rise', rally: 'banner', rend: 'charge-draw', wilt: 'garden-close', evolve: 'garden-evolve', reborn: 'garden-reborn', zap: 'zap' }
