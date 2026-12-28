import { exitOf, YARD } from '../rules/levels.ts'
import type { Blade } from '../../../content/sections.ts'
import { extrasOf, statsOf, valueOf, type TechniqueCardId } from '../rules/cards.ts'
import { COMBO_TICKS, rankOf, SLIPS, timesOf } from '../rules/combo.ts'
import { FURY, RIFT, RIFT_SHARE, RIFT_WINDS } from '../rules/foes.ts'
import { difficulties } from '../rules/difficulty.ts'
import { ENDS, AIR_COMBO, BOSS_OPENS, CEILING, DRAWN_CEILING, drawnPopOf, ELAN_LASTS, elanOf, HANGS, HEAVY, LAUNCH, popOf, QUICKENS, RARE } from '../rules/juggle.ts'
import { boltReach, CARD_EVERY, needed, skillCooldown, skillDamage, skillsAt } from '../rules/growth.ts'
import { PARRY, POISE } from '../rules/parry.ts'
import { waned } from '../rules/wanes.ts'
import { PAIRED, realmCard, slotOf, type Slot } from '../rules/realms.ts'
import { poolShield, PER_CHARGE, POOL_CAP, POOL_FLOOR, SATED, EVOLVES, ASCENDED, ECLOSION, IRON, GROWN, grownSkills } from '../rules/pool.ts'
import { rise } from './foes.ts'
import { floorAt } from './ground.ts'
import { borrow, fallen, plucked, soaking, strength } from './passives.ts'

export { floorAt, ledgeUnder } from './ground.ts'
import type { Foe, GameEvent, Origin, Shot, Status, World, Zone } from './types.ts'

const PLAYER_TALL = 88
/** How tall the player stands right now. Plenty passes over someone crouching or sliding. */
export const height = ({ state }: World['player']) => (state === 'crouch' || state === 'slide' ? 46 : PLAYER_TALL)

/** The ground the player stands on or is above, which is where techniques of the ground come up. */
export const footing = (w: World) => floorAt(w, w.player.x, w.player.y)

export const has = (w: World, id: TechniqueCardId) => w.run.techniques.includes(id)
/** An ability card's number with the copies held, or 0 without the card. */
export const card = (w: World, id: TechniqueCardId) => (has(w, id) ? valueOf(id, w.run.stacks[id] ?? 1) : 0)
/** How many stacked cards bring this small effect. */
export const small = (w: World, id: keyof World['extras']) => w.extras[id] ?? 0
/** Whether this blade's technique has turned into its True Realm. */
export const realm = (w: World, blade: Blade, slot: Slot) => w.run.blade === blade && w.run.realms.includes(`${blade}-${slot}`)
/** Whether it has turned into the variant instead. */
export const varied = (w: World, blade: Blade, slot: Slot) => w.run.blade === blade && w.run.realms.includes(`${blade}-${slot}-b`)
/** How much sooner the cards made for a technique's True Realm bring it back, or fill the gauge for it. */
export const paired = (w: World, slot: Slot) => {
  const id = w.run.realms.find((one) => slotOf(one) === slot)
  return id ? PAIRED * realmCard(id).pairs.filter((one) => has(w, one)).length : 0
}
/** The blade whose first True Realm is running through the sword right now. */
export const imbued = (w: World, blade: Blade) => w.player.imbue > 0 && w.run.blade === blade
/** Whether golden pollen is at work, and whether it works together with a black lily, which halves both. */
export const grove = (w: World) => w.player.pollen > 0 && varied(w, 'koyoi', 1)
export const united = (w: World) => grove(w) && imbued(w, 'koyoi')
/** Ticks one of the first two techniques takes to come back. */
export const restOf = (w: World, slot: 0 | 1) =>
  Math.round(w.kit.abilities[slot].cooldown * w.stats.cooldown * skillCooldown(w.run.skills[slot]) * (1 - paired(w, slot)) * (slot === 1 ? 1 - card(w, 'open-sleeve') : w.run.blade === 'tobimune' && !w.kit.abilities[0].realm ? 1 - card(w, 'second-step') : 1))
/** Whether Suzaku burns black right now. */
export const blackFire = (w: World) => w.player.flames > 0 && varied(w, 'tobimune', 2)
/** Whether the giant mimosa's pollen is at work. */
export const breathing = (w: World) => w.player.pollen > 0 && realm(w, 'koyoi', 1)
export const emit = (w: World, event: GameEvent) => void w.events.push(event)
export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
/** Whether everyone on a normal level is beaten, so that the gate at its right end stands open. */
export const gateOpen = ({ plan, stretch, phase }: World) => plan.kind === 'normal' && stretch + 1 === plan.stretches.length && phase !== 'fight'
/** Whether the player is on the way into the gate. Nobody steers them any more. */
export const entering = ({ plan, phase }: World) => plan.kind === 'normal' && (phase === 'clear' || phase === 'won')
/** The sides of the stretch being fought over. The right one moves on once it is clear. */
export const bounds = (w: World) => {
  const { plan, stretch, phase } = w
  const next = phase === 'open' && stretch + 1 < plan.stretches.length ? 2 : 1
  // No further than the middle of the gate
  if (entering(w)) return { left: stretch * plan.wide, right: exitOf(plan) + 24 }
  return { left: stretch * plan.wide, right: (stretch + next) * plan.wide + (gateOpen(w) ? YARD : 0) }
}

export const tall = (foe: Foe) => 90 * foe.type.size
export const wide = (foe: Foe) => 20 * foe.type.size
export const alive = (foe: Foe) => foe.state !== 'dead'
export const living = (w: World) => w.foes.filter(alive)

export const touches = (foe: Foe, x: number, y: number, halfW: number, halfH: number) =>
  Math.abs(foe.x - x) <= halfW + wide(foe) && foe.y <= y + halfH && foe.y + tall(foe) >= y - halfH

/** How far up and down a charged cut reaches from its line, and how much further for someone in the air. */
const THICK = { usual: 52, aloft: 46 } as const
/** Whether someone is on the straight line between two places, or as close to it as `thick` allows. They are measured from the middle of a body. */
export const crossed = (foe: Foe, a: { x: number; y: number }, b: { x: number; y: number }, aimY: number, thick: number = THICK.usual) => {
  const [dx, dy] = [b.x - a.x, b.y - a.y]
  const middle = foe.y + tall(foe) / 2
  const along = clamp(((foe.x - a.x) * dx + (middle - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1)
  // Ahead it is as thick as a slash is high, and the same to the sides the steeper it goes
  return Math.abs(foe.x - a.x - along * dx) <= wide(foe) + thick * Math.abs(aimY) && Math.abs(middle - a.y - along * dy) <= tall(foe) / 2 + thick + (foe.state === 'aloft' ? THICK.aloft : 0)
}

/** Whether helpers keep this boss from being hurt. */
export const isSealed = (w: World, foe: Foe) => foe.boss && w.foes.some((other) => other.seals === foe.key && alive(other))
/** Whether this is The Peerless One in his last phase, and how furious he has become in it: the share of his health that is gone. */
export const final = ({ id, phase }: Foe) => id === 'shadow' && phase === FURY.phase
export const fury = (foe: Foe) => (final(foe) ? clamp(1 - foe.hp / foe.maxHp, 0, 1) : 0)
/** How hard an enemy hits right now. */
export const might = (w: World, foe: Foe) => foe.strength * (w.rallied && !foe.type.rallies ? 1.3 : 1) * (final(foe) ? difficulties[w.run.difficulty].last.damage * (1 + FURY.damage * fury(foe)) : 1)

export const heal = (w: World, amount: number) => {
  const before = w.run.hp
  w.run.hp = Math.min(w.stats.maxHp, before + amount)
  if (w.run.hp - before >= 1) emit(w, { type: 'heal', x: w.player.x, y: w.player.y + PLAYER_TALL })
}

/** Fills the special gauge, or what stands in for it: Magatsumi's life pool only takes what isn't earned by plain hits. */
export const charge = (w: World, amount: number, hit = false) => {
  if (w.run.blade !== 'magatsumi') w.player.gauge = Math.min(100, w.player.gauge + amount)
  else if (!hit) absorb(w, amount * PER_CHARGE)
}
/** Adds to Magatsumi's life pool, which evolves its techniques. */
export const absorb = (w: World, life: number) => {
  const { run, player: p } = w
  if (run.blade !== 'magatsumi' || p.state === 'dead') return
  run.pool = Math.min(POOL_CAP, run.pool + Math.round(life * (run.evo === 3 ? SATED : 1)))
  while (run.evo < 3 && run.pool >= EVOLVES[run.evo as 0 | 1 | 2]) {
    run.evo++
    // Fully grown, it never closes again
    if (run.evo === 3) {
      run.open = true
      w.stats = statsOf(run, w.extras)
      run.hp += GROWN.health
    }
    p.safe = Math.max(p.safe, 60)
    w.hold = Math.max(w.hold, 12)
    emit(w, { type: 'burst', kind: 'evolve', x: p.x, y: p.y + 45, face: p.face, r: run.evo })
  }
}
/** What healing and techniques leave in the pool. Only the final form's own move takes it lower than that. */
export const floorOf = ({ run }: World) => (run.evo === 3 ? Math.min(POOL_FLOOR, run.pool) : 0)
/** Whether the player's final form is cutting, and everything else stands still until that takes effect. */
export const hushed = ({ player: p }: World) => p.state === 'sever' && p.t < ECLOSION.lands
/** Whether The Peerless One is about to. Nothing stops him any more. */
export const rifting = (foe: Foe) => attacking(foe) && foe.moves[foe.move]?.kind === 'rift'
/** Whether he has made his cut, and it hasn't landed yet. */
export const sheathing = (foe: Foe) => rifting(foe) && (foe.state === 'windup' ? foe.t >= RIFT_WINDS : foe.t === 0)
/** Whether he is getting up for his last phase, which ends in that cut. */
export const claiming = (foe: Foe) => foe.state === 'rise' && final(foe)
/** Whether he has begun it, and it hasn't landed yet. Nobody else can move for as long as that takes. */
export const cutting = (foe: Foe) => claiming(foe) || (rifting(foe) && (foe.state === 'windup' || foe.t === 0))
/** Whether he has stopped fighting for it, just before and after as well. */
const pausing = (foe: Foe) => rifting(foe) || (foe.state === 'recover' && foe.moves[foe.move]?.kind === 'rift') || (foe.doom > 0 && foe.doom <= RIFT.calm && foe.state === 'walk')
/** The share of the player's health his cut takes, by what he has lost since he began to count. */
export const riftShare = ({ braced, hp, maxHp, opening }: Foe) => opening ? RIFT_SHARE.opening : RIFT_SHARE.most - (RIFT_SHARE.most - RIFT_SHARE.least) * clamp((braced - hp) / (maxHp * RIFT_SHARE.asks), 0, 1)
/** His cut goes through whatever protects the player, but never takes the last of their health. */
export const cleave = (w: World, foe: Foe) => {
  const p = w.player
  if (p.state === 'dead') return
  const lost = Math.min(w.run.hp * riftShare(foe), w.run.hp - 1)
  w.run.hp -= Math.max(0, lost)
  w.tookDamage = true
  w.hold = Math.max(w.hold, 26)
  p.safe = Math.max(p.safe, 70)
  if (p.state !== 'cast' && p.state !== 'draw' && p.state !== 'sever') Object.assign(p, { state: 'hurt', t: 0, vx: 0 })
  emit(w, { type: 'burst', kind: 'sever', x: foe.x, y: foe.y + 60, face: foe.face, r: 1 })
  emit(w, { type: 'hurt', x: p.x, y: p.y + 50, amount: Math.round(Math.max(0, lost)) })
}

/** Takes life out of the pool. False, and nothing is taken, if there isn't enough. The final form always has enough, but never goes below its floor. */
export const spend = (w: World, life: number) => {
  const { run } = w
  if (run.evo < 3 && run.pool < life) return false
  run.pool = Math.max(floorOf(w), run.pool - life)
  return true
}
/** Whether Magatsumi has reached its final form. */
export const ascended = ({ run }: Pick<World, 'run'>) => run.blade === 'magatsumi' && run.evo === 3

export const afflict = (foe: Foe, status: Status, ticks: number) => {
  // Bosses shake things off sooner
  const kept = foe.boss && status !== 'marked' && status !== 'soaked' && status !== 'cracked' && status !== 'charred' ? ticks * (status === 'drunk' ? 0.6 : status === 'drenched' ? 0.4 : 0.3) : ticks
  foe.status[status] = Math.max(foe.status[status], Math.round(kept))
}

/** What Emberwing's fire does each half second: usually, out of Pyre Mantle, and out of the Awakened one. Everything else burns as usual. */
export const HEATS = { usual: 3, mantle: 5, awakened: 10 } as const
/** What its black fire does each time, and how much more those it burns take from everything. */
export const CHARRED = { damage: 3, more: 0.2, lasts: 240 } as const
/** The fire that Pyre Mantle puts into every slash, and around the player. */
export const kindle = (w: World, foe: Foe, ticks: number) => {
  if (blackFire(w)) return afflict(foe, 'charred', CHARRED.lasts)
  afflict(foe, 'burning', ticks)
  foe.heat = Math.max(foe.heat, realm(w, 'tobimune', 2) ? HEATS.awakened : HEATS.mantle)
}

/** What Stormcoil's lightning leaves behind. sim/foes.ts plays it. */
export const zap = (w: World, foe: Foe) => {
  afflict(foe, 'zapped', ZAPS.lasts)
  react(w, foe)
}
/** Freezes someone, for longer if they are drenched. */
export const chill = (w: World, foe: Foe, ticks: number) => {
  afflict(foe, 'frozen', ticks * (foe.status.drenched > 0 ? 1.6 : 1))
  react(w, foe)
}
/** Lightning in ice breaks it: a hard blow that leaves cracks, and everyone beside it is cut. The ice of someone drenched holds on for half as long again. */
const react = (w: World, foe: Foe) => {
  if (!alive(foe) || foe.status.frozen === 0 || foe.status.zapped === 0 || foe.settles > 0) return
  const { frozen, drenched } = foe.status
  foe.settles = 45
  // The cracks count for the blow that makes them, too
  afflict(foe, 'cracked', CRACKS.lasts)
  shatter(w, foe, CRACKS)
  if (alive(foe) && drenched > 0) foe.status.frozen = Math.round(frozen / 2)
}
/** That blow, what it does to everyone beside it, how much more someone with cracks takes, and for how long. */
export const CRACKS = { damage: 50, beside: 20, more: 0.25, lasts: 300 } as const
/** Ticks it lasts, ticks between two jolts, what each does, for how many ticks it halts them: a fiftieth of a second, and how much harder water makes it, on top of what it does to every effect. */
/** How much more the drenched take from every other status effect: burning, jolts and breaking ice. */
export const DRENCHED = 1.5
export const ZAPS = { lasts: 180, every: 18, damage: 3, halts: 1, drenched: 5 / 3 } as const

/** How many times an enemy can be made to flinch before it shrugs that off for a while. */
export const FIRM = 3
/** The least it takes to stop anyone in the middle of an attack: about a whole combo on Steady. */
const SET = 18

export interface Hit {
  damage: number
  /** Which way it pushes, and how hard. */
  push?: number
  lift?: number
  /** A plain slash, which cards can add to. */
  slash?: boolean
  /** The last slash of a combo. */
  last?: boolean
  /** Damage that shouldn't flinch, count towards the combo or trigger anything. */
  quiet?: boolean
  /** A slash upwards, which throws whoever it can into the air. */
  launch?: boolean
  /** One of many cuts of the same blow, which doesn't keep anyone in the air by itself. */
  light?: boolean
  /** Out of a charge, which shakes even those in the middle of an attack. */
  drawn?: boolean
  /** From something that goes on by itself, like a bed of lilies. It doesn't keep anyone in the air, either. */
  lasting?: boolean
  /** From a status effect, which hurts the drenched more. */
  ail?: boolean
  /** Hit by another foe, so it earns no gauge. */
  stray?: boolean
  /** Already the full amount: nothing makes it more or less. */
  exact?: boolean
  /** Which attack it belongs to, for those that can hit the same enemy more than once. Each hit after the first does less. */
  volley?: number
}

/** Adds to the score, times what the combo is worth. */
export const earn = (w: World, points: number) => {
  w.run.score += Math.round(points * difficulties[w.run.difficulty].score * timesOf(w.combo, card(w, 'encore')))
}

/** The share of each hit that Shared Cup passes on. */
const SHARED = 0.9
/** Zapped and drenched at once: how far a hit runs on, to how many, and the share of it they take. */
export const CONDUCTS = { reach: 220, most: 4, share: 0.3 } as const

/** Counts a hit that landed, and keeps the combo going. One on an enemy in the air is worth more, and what is over adds up. */
const chain = (w: World, worth = 1) => {
  const p = w.player
  const [before, was] = [rankOf(w.combo), w.combo]
  p.spare += worth - 1
  w.combo += 1 + Math.floor(p.spare)
  p.spare -= Math.floor(p.spare)
  w.comboT = comboLasts(w)
  // A long clean stretch makes up for a mistake
  if (passes(was, w.combo, 25) && w.slips > 0) w.slips--
  w.run.bestCombo = Math.max(w.run.bestCombo, w.combo)
  const rank = rankOf(w.combo)
  if (rank === before) return
  emit(w, { type: 'rank', rank })
  if (has(w, 'applause')) {
    heal(w, w.stats.maxHp * card(w, 'applause'))
    charge(w, 10)
  }
}
/** Whether counting on from one number to the other gets to a multiple of `every`. */
const passes = (from: number, to: number, every: number) => Math.floor(to / every) > Math.floor(from / every)

/** Ticks the combo waits for the next hit. */
export const comboLasts = (w: World) => Math.round(COMBO_TICKS * (1 + card(w, 'long-breath')) + small(w, 'linger') * 30)

export const loseCombo = (w: World) => {
  if (w.combo >= 10) emit(w, { type: 'comboLost' })
  w.combo = w.comboT = w.slips = w.player.spare = 0
}

/** Being hit takes half of the time left, and too many hits take the combo. */
const slip = (w: World) => {
  if (w.combo === 0) return
  w.slips++
  if (w.slips >= SLIPS + (has(w, 'unbroken') ? 2 : 0)) return loseCombo(w)
  w.comboT = Math.max(1, Math.round(w.comboT * (1 - 0.5 * (1 - Math.min(1, card(w, 'unbroken'))))))
}

/** Works out the player's stats and small effects again, after they have grown. */
const refresh = (w: World) => {
  w.run.skills = skillsAt(w.run.grade)
  w.extras = extrasOf(w.run.techniques, w.run.stacks)
  w.stats = statsOf(w.run, w.extras)
}

/** Experience towards the player's own next level. */
const learn = (w: World, amount: number) => {
  const { run } = w
  run.exp += Math.round(amount * difficulties[run.difficulty].exp * (1 + 0.1 * small(w, 'wise')))
  while (run.exp >= needed(run.grade)) {
    run.exp -= needed(run.grade)
    run.grade++
    if (run.grade % CARD_EVERY === 0) run.cards++
    const before = w.stats.maxHp
    refresh(w)
    // The new health comes with it, and a little more
    run.hp = Math.min(w.stats.maxHp, run.hp + w.stats.maxHp - before + w.stats.maxHp * 0.05)
    emit(w, { type: 'grown', grade: run.grade, x: w.player.x, y: w.player.y })
  }
}

/** The small shake that stacked cards add to a dash, a parry or a hit taken. */
export const shock = (w: World) => {
  const p = w.player
  const count = small(w, 'shock')
  if (!count) return
  emit(w, { type: 'burst', kind: 'shock', x: p.x, y: p.y + 40, face: p.face, r: 110 })
  for (const foe of living(w)) if (touches(foe, p.x, p.y + 45, 110, 80)) hurtFoe(w, foe, { damage: 8 * count, quiet: true, push: Math.sign(foe.x - p.x) * 4 })
}

/** Frozen, stunned, drunk, zapped or blinded: what cards about helpless enemies look for. */
const ailing = ({ status }: Foe) => status.frozen > 0 || status.stunned > 0 || status.drunk > 0 || status.zapped > 0 || status.blinded > 0

/** Zones that enemies left. */
export const hostile = ({ kind }: Zone) => kind === 'garden' || kind === 'snare' || kind === 'tide' || kind === 'haven'

const beat = (w: World, foe: Foe) => {
  foe.state = 'dead'
  foe.t = 0
  if (foe.petals > 0 && !onward(w, foe, foe.petals)) scatter(w, foe)
  foe.petals = 0
  if (!foe.type.still && foe.id !== 'double') w.run.beaten++
  if (foe.boss) w.run.bosses++
  earn(w, foe.type.points * (1 + w.run.level * 0.05))
  learn(w, foe.type.exp * (1 + w.run.level * 0.03))
  emit(w, { type: 'beaten', x: foe.x, y: foe.y + tall(foe) / 2, key: foe.key, big: foe.boss })
  if (has(w, 'quick-sheath')) w.player.cooldowns = w.player.cooldowns.map((c) => Math.max(0, c - card(w, 'quick-sheath') * 60)) as [number, number]
  if (w.run.skills[0] >= 9) w.player.cooldowns[0] = Math.max(0, w.player.cooldowns[0] - 60)
  heal(w, w.stats.maxHp * ((w.stats.mend - 0.14) * 0.12 + 0.01 * small(w, 'leech')))
  if (foe.traits.includes('cinder'))
    addShot(w, { kind: 'drop', mine: false, x: foe.x, y: floorAt(w, foe.x, foe.y) + 24, w: 74, h: 54, damage: 9 * foe.strength, wait: 46, life: 5, pierce: true })
  if (foe.status.burning > 0 && has(w, 'kindling')) {
    emit(w, { type: 'burst', kind: 'cinder', x: foe.x, y: foe.y + 30, face: 1, r: 120 })
    for (const near of living(w))
      if (touches(near, foe.x, foe.y + 40, 120, 90)) {
        afflict(near, 'burning', 150)
        hurtFoe(w, near, { damage: card(w, 'kindling'), quiet: true })
      }
  }
  fallen(w, foe)
  const freed = foe.seals === null ? undefined : w.foes.find((other) => other.key === foe.seals)
  if (freed && alive(freed) && !isSealed(w, freed)) {
    // Open for a while, for everyone who worked for it
    Object.assign(freed, { state: 'flinch', t: 0, line: [], vx: 0, open: true })
    freed.status.stunned = BOSS_OPENS
    // The Peerless One has to start counting all over
    if (final(freed)) Object.assign(freed, { doom: RIFT.every, braced: freed.hp, opening: false })
    emit(w, { type: 'burst', kind: 'unseal', x: freed.x, y: freed.y + tall(freed) / 2, face: 1, r: 160 })
  }
  // Whatever a boss called in leaves with it
  if (foe.boss) {
    w.hold = 16
    w.shots = w.shots.filter((shot) => shot.mine)
    w.zones = w.zones.filter((zone) => !hostile(zone))
    for (const other of living(w)) beat(w, other)
  }
}

/** The ice around a foe breaks: from any hit with Yui's True Realm, and from lightning always. */
const shatter = (w: World, foe: Foe, { damage, beside }: { damage: number; beside: number }) => {
  foe.status.frozen = 0
  foe.shaken = foe.type.poise
  emit(w, { type: 'burst', kind: 'shatter', x: foe.x, y: foe.y + tall(foe) / 2, face: 1, r: 120 })
  for (const near of living(w)) if (near === foe || touches(near, foe.x, foe.y + 40, 120, 90)) hurtFoe(w, near, { damage: near === foe ? damage : beside, quiet: true, ail: true })
}

/** In the middle of an attack. */
const attacking = ({ state }: Foe) => state === 'windup' || state === 'strike'
/** Unable to do anything at all, for longer than a jolt of lightning takes. */
const helpless = ({ status }: Foe) => status.frozen > 0 || status.stunned > ZAPS.halts
/** Hindered on its feet, or in its head. */
const hindered = ({ status }: Foe) => status.frozen > 0 || status.stunned > 0 || status.slowed > 0 || status.drenched > 0 || status.zapped > 0 || status.drunk > 0 || status.marked > 0

/**
 * Whether a slash upwards can throw it into the air. Never what is built or rooted in place, nor anyone behind a shield. Bosses
 * only after their own mechanic has brought them down, rare enemies while they are stunned and not again soon after, and nobody in the middle of an
 * attack, unless something hinders them.
 */
const loose = (foe: Foe) => {
  const { type, boss, open, shield, status } = foe
  if (type.still || rifting(foe) || foe.state === 'land' || shield > 0) return false
  if (boss || type.name) return status.stunned > 0 && (open || !boss) && foe.planted === 0
  return !attacking(foe) || hindered(foe)
}

/** The share of a throw that is left for someone this heavy, and how many blows it has taken in the air, as far as its weight goes. */
const weightOf = ({ boss, type }: Foe) => (boss ? HEAVY.boss : type.name ? HEAVY.rare : 1)
export const tiredness = ({ boss, type, juggled }: Foe) => juggled * (!boss && type.name ? RARE.tires : 1)

/** Throws it up. */
const toss = (w: World, foe: Foe) => {
  Object.assign(foe, { state: 'aloft', t: 0, juggled: 0, lifted: [0, 0, 0], hung: 0, shaken: 0, perch: null, leaps: 0, vx: 0, vy: LAUNCH.up * weightOf(foe) })
  foe.y += 0.1
  emit(w, { type: 'juggle', n: 0, x: foe.x, y: foe.y + tall(foe) / 2, key: foe.key })
}

/** Keeps it up there a little longer, right in front of the player. A charged cut throws it higher. It makes the player stronger. */
const pop = (w: World, foe: Foe, drawn = false, ends = false) => {
  const p = w.player
  // Once a boss or a rare enemy has recovered, nothing holds it any more
  if ((foe.boss || foe.type.name) && foe.status.stunned === 0) return
  const tired = tiredness(foe)
  const share = popOf(tired) / popOf(0)
  const up = drawn ? drawnPopOf(tired, weightOf(foe)) : popOf(tired, weightOf(foe)) * (ends ? ENDS : 1)
  foe.juggled++
  const room = clamp((p.y + (drawn ? DRAWN_CEILING : CEILING) - foe.y) / 60, 0, 1)
  foe.hung = Math.round(HANGS.ticks * share)
  p.elan++
  p.elanT = ELAN_LASTS
  if (p.elan >= QUICKENS.from && p.quick === 'no') p.quick = 'ready'
  // The last few no longer slow its fall
  if (up > 0) foe.vy = Math.max(foe.vy, up * room)
  foe.vx = clamp((p.x + p.face * 46 - foe.x) * 0.07, -3.2, 3.2)
  emit(w, { type: 'juggle', n: foe.juggled, x: foe.x, y: foe.y + tall(foe) / 2, key: foe.key })
}

/** Who counts as beside someone, for what hits harder with nobody there to share it, and how much harder Palebloom's techniques do then. */
export const COMPANY = { reach: 140, high: 170, alone: 1.3 } as const
export const beside = (w: World, foe: Foe) => living(w).filter((other) => other !== foe && other.state !== 'arrive' && touches(other, foe.x, foe.y + 45, COMPANY.reach, COMPANY.high))
export const lonely = (w: World, foe: Foe) => (beside(w, foe).length ? 1 : COMPANY.alone)

/** Petals: what each does as they burst, to whoever they are stuck in and to those beside, how far, the share of full health it heals and how many do,
    what it does as it lands, how far they fly, and as how many at most. Any number of them can stick in someone. */
export const PETALS = { lasts: 600, damage: 20, beside: 10, reach: 130, heals: 0.01, healing: 10, up: 26, lands: 6, flies: 800, bunches: 12 } as const
/** Whom petals go for: whoever has the least health left within their reach, so that they add up there and move on to the stronger ones. */
export const weakest = (w: World, x: number, but?: Foe) =>
  living(w)
    .filter((foe) => foe !== but && foe.state !== 'arrive' && Math.abs(foe.x - x) < PETALS.flies)
    .sort((a, b) => a.hp - b.hp || Math.abs(a.x - x) - Math.abs(b.x - x))[0]
/** Petals that whoever they were stuck in no longer needs burst out and fly on to whoever is weakest. False if there is nobody for them. */
const onward = (w: World, foe: Foe, count: number) => {
  const next = weakest(w, foe.x, foe)
  if (!next) return false
  const before = w.from
  w.from = 0
  const y = foe.y + tall(foe) * 0.55
  const shots = Math.min(count, PETALS.bunches)
  for (let i = 0; i < shots; i++) {
    // Up and out in a fan first
    const side = shots === 1 ? 0 : (2 * i) / (shots - 1) - 1
    const bunch = Math.floor(count / shots) + (i < count % shots ? 1 : 0)
    addShot(w, { kind: 'petal', mine: true, x: foe.x + side * 14, y, vx: side * 7, vy: 9 - Math.abs(side) * 4, w: 18, h: 22, damage: PETALS.lands * bunch, wait: i * 2, life: 130, seeks: next.key, bunch })
  }
  emit(w, { type: 'burst', kind: 'petals', x: foe.x, y, face: 1, r: PETALS.reach * 0.6, step: 0 })
  w.from = before
  return true
}
/** All petals stuck in someone burst at once. */
export const scatter = (w: World, foe: Foe) => {
  const count = foe.petals
  foe.petals = foe.fuse = 0
  if (count === 0) return
  const before = w.from
  w.from = 0
  // They keep someone in the air up, whatever else has
  foe.lifted[0] = -1
  emit(w, { type: 'burst', kind: 'petals', x: foe.x, y: foe.y + tall(foe) / 2, face: 1, r: PETALS.reach, step: count })
  const left = foe.hp
  hurtFoe(w, foe, { damage: PETALS.damage * count * lonely(w, foe), lift: 4 })
  // More than it took to beat it, so the rest is for someone else
  const spare = alive(foe) || left <= 0 ? 0 : count - Math.min(count, Math.ceil(left / ((left - foe.hp) / count)))
  if (spare > 0) onward(w, foe, spare)
  for (const near of living(w)) if (near !== foe && touches(near, foe.x, foe.y + 40, PETALS.reach, 100)) hurtFoe(w, near, { damage: PETALS.beside * (count - spare), push: Math.sign(near.x - foe.x) * 3, lift: 4 })
  heal(w, w.stats.maxHp * PETALS.heals * Math.min(count, PETALS.healing))
  w.from = before
}
/** Sets them off, a moment later. */
const trigger = (foe: Foe, ticks: number) => {
  if (foe.petals > 0 && foe.fuse === 0) foe.fuse = ticks
}

export const hurtFoe = (w: World, foe: Foe, { damage, push = 0, lift = 0, slash = false, last = false, quiet = false, launch = false, light = false, drawn = false, lasting = false, ail = false, stray = false, exact = false, volley }: Hit) => {
  if (!alive(foe) || foe.state === 'intro' || foe.state === 'rise') return false
  const at = { x: foe.x, y: foe.y + tall(foe) * 0.6 }
  if (isSealed(w, foe)) {
    if (!quiet) emit(w, { type: 'ward', ...at, key: foe.key })
    return true
  }
  const move = foe.moves[foe.move]
  if (slash && !quiet && foe.state === 'strike' && move?.kind === 'stance') {
    // It was waiting for exactly this
    emit(w, { type: 'clang', ...at, key: foe.key, big: true })
    Object.assign(foe, { move: move.then ?? 0, state: 'windup', t: 0, struck: false, face: w.player.x < foe.x ? -1 : 1 })
    return true
  }
  if (foe.ward > 0 && !quiet) {
    foe.ward--
    emit(w, { type: 'ward', ...at, key: foe.key })
    return true
  }
  const p = w.player
  let behindShield = 1
  if (foe.shield > 0 && !quiet && !stray && (p.x - foe.x) * foe.face > 0 && p.y < foe.y + 58 && foe.state !== 'flinch' && foe.status.stunned === 0 && foe.status.frozen === 0) {
    foe.shield -= slash ? (last ? 2 : 1) * (has(w, 'heavy-hand') ? 2 : 1) : 1
    // Techniques get through in part, slashes don't
    behindShield = slash ? 0 : 0.5
    if (foe.shield <= 0) {
      foe.shield = 0
      Object.assign(foe, { state: 'flinch', t: 0, vx: push * 0.6 })
      afflict(foe, 'stunned', 90)
      emit(w, { type: 'burst', kind: 'break', x: foe.x + foe.face * 24, y: foe.y + 50, face: foe.face, r: 60 })
    } else emit(w, { type: 'clang', x: foe.x + foe.face * 24, y: foe.y + 50, key: foe.key })
    if (slash) {
      chain(w)
      return true
    }
  }
  let power = damage * w.stats.damage * w.kit.damage * behindShield
  if (stray || exact) power = damage
  else {
    power *= strength(w, foe, drawn)
    if (!slash && w.from !== null) power *= skillDamage(w.run.skills[w.from]) * (ascended(w) ? grownSkills(w.run.pool) : 1) * (w.from === 2 ? 1 + card(w, 'grand-finale') * Math.min(1, w.combo / 100) : 1)
    if (p.zeal > 0) power *= 1.25
    power *= 1 + POISE.damage * p.poise
    if (w.rallied && !foe.type.rallies) power *= 0.8
    if (p.cloak > 0) power *= varied(w, 'enten', 2) ? 2.2 : 1.4
    power *= 1 + elanOf(p.elan)
    if (p.pollen > 0) power *= united(w) ? 1.4 : varied(w, 'koyoi', 1) ? 1.8 : breathing(w) ? 1.35 : 1.2
    if (p.boost > 0) power *= p.might
    if (blackFire(w)) power *= 1.75
    if (p.night > 0) power *= 1.4
    if (has(w, 'last-stand') && w.run.hp < w.stats.maxHp * 0.3) power *= 1 + card(w, 'last-stand')
    if (has(w, 'crescendo')) power *= 1 + Math.min(w.combo * 0.01, card(w, 'crescendo'))
    if (has(w, 'final-cut') && foe.hp < foe.maxHp / 4) power *= 1 + card(w, 'final-cut')
    if (has(w, 'shatter') && ailing(foe)) power *= 1 + card(w, 'shatter')
    if (!quiet && small(w, 'crit') && (p.counted + 1) % 8 === 0) power *= 1 + small(w, 'crit')
    if (slash) {
      if (has(w, 'opening-cut') && foe.state === 'windup') power *= 1 + card(w, 'opening-cut')
      if (p.y > 0) power *= 1 + card(w, 'swallow-cut') + card(w, 'sky-step')
      if (has(w, 'back-cut') && (p.x - foe.x) * foe.face < 0) power *= 1 + card(w, 'back-cut')
      if (has(w, 'riposte') && p.riposte > 0) power *= 1 + card(w, 'riposte')
      if (imbued(w, 'kuregumo')) power *= varied(w, 'kuregumo', 0) ? 1.75 : 1.25
      if (p.mask > 0) power *= 3
      if (w.zones.some((zone) => zone.kind === 'pool' && Math.abs(zone.x - foe.x) < zone.w && Math.abs(zone.y - foe.y) < zone.h)) power *= WHIRLED
      if (imbued(w, 'kumeyuri') && foe.status.drunk > 0) power *= 2
    }
  }
  if (foe.status.marked > 0) power *= p.hush > 0 ? 1.4 : 1.35
  if (foe.status.cracked > 0) power *= 1 + CRACKS.more
  if (foe.status.charred > 0) power *= 1 + CHARRED.more
  if (ail && foe.status.drenched > 0) power *= DRENCHED
  if (pausing(foe)) power *= RIFT.shields
  if (volley !== undefined) {
    if (!exact) power *= waned(foe.worn.filter((one) => one === volley).length)
    foe.worn = [...foe.worn.slice(-15), volley]
  }
  const amount = Math.max(1, Math.round(power))
  w.run.damage += stray ? 0 : Math.min(amount, Math.max(0, foe.hp))
  foe.hp -= amount
  emit(w, { type: 'hit', ...at, amount, strong: !quiet && damage >= 18, key: foe.key, way: quiet ? 0 : Math.sign(push) || p.face, slash })

  if (!quiet && !stray) {
    p.counted++
    if (!drawn) plucked(w)
    const before = w.combo
    chain(w, foe.state === 'aloft' ? AIR_COMBO : 1)
    earn(w, 5)
    // The stronger specials that last would otherwise pay for themselves and never end
    const special = w.kit.abilities[2].realm !== undefined
    const spent = special && (p.cloak > 0 || p.flames > 0 || p.share > 0 || p.rain > 0) ? 0.3 : 1
    if (p.share > 0) {
      // With nobody left to share it with, the cup is all theirs
      if (living(w).length === 1) hurtFoe(w, foe, { damage: damage * SHARED, quiet: true })
      for (const other of living(w)) {
        if (other === foe) continue
        hurtFoe(w, other, { damage: damage * SHARED, quiet: true })
        if (w.tick % 3 === 0) emit(w, { type: 'burst', kind: 'spark', ...at, face: 1, r: 10, toX: other.x, toY: other.y + tall(other) * 0.6 })
      }
    }
    // Lightning in the water runs on to whoever is close
    if (foe.status.zapped > 0 && foe.status.drenched > 0) {
      const beside = living(w).filter((other) => other !== foe && Math.abs(other.x - foe.x) < CONDUCTS.reach && Math.abs(other.y - foe.y) < 120).slice(0, CONDUCTS.most)
      for (const other of beside) hurtFoe(w, other, { damage: damage * CONDUCTS.share, quiet: true })
      if (beside.length && w.tick % 3 === 0) emit(w, { type: 'burst', kind: 'spark', ...at, face: 1, r: 10, toX: beside[0]!.x, toY: beside[0]!.y + tall(beside[0]!) * 0.6 })
    }
    charge(w, (slash ? 3 : 1.2) * spent * (1 + card(w, 'overflow') + 0.12 * small(w, 'gauge') + paired(w, 2)), true)
    if (has(w, 'red-thread') && passes(before, w.combo, 10)) {
      emit(w, { type: 'burst', kind: 'thread', ...at, face: 1, r: 0, toX: p.x, toY: p.y + 50 })
      heal(w, w.stats.maxHp * card(w, 'red-thread'))
    }
    if (has(w, 'steam-burst') && foe.status.burning > 0 && (foe.status.slowed > 0 || foe.status.drenched > 0 || ailing(foe))) {
      foe.status.burning = foe.status.slowed = foe.status.frozen = 0
      emit(w, { type: 'burst', kind: 'steam', ...at, face: 1, r: 120 })
      for (const near of living(w)) if (touches(near, foe.x, foe.y + 40, 120, 90)) hurtFoe(w, near, { damage: card(w, 'steam-burst'), quiet: true })
    }
    if (slash) {
      if (last) soaking(w, foe)
      if (imbued(w, 'kumeyuri')) afflict(foe, 'drunk', 300)
      if (imbued(w, 'kuregumo')) {
        zap(w, foe)
        emit(w, { type: 'burst', kind: 'spark', x: p.x + p.face * 30, y: p.y + 50, face: p.face, r: 10, toX: at.x, toY: at.y })
      }
      if (imbued(w, 'kuregumo') && varied(w, 'kuregumo', 0))
        for (const other of living(w).filter((one) => one !== foe && Math.abs(one.x - foe.x) < boltReach(w.run.skills[0])).slice(0, 2 + Math.floor(w.run.skills[0] / 3))) {
          emit(w, { type: 'burst', kind: 'bolt', x: other.x, y: other.y, face: p.face, r: 40 })
          hurtFoe(w, other, { damage: 12, quiet: true })
          zap(w, other)
        }
      if (p.cloak > 0 && realm(w, 'enten', 2)) heal(w, w.stats.maxHp * 0.004)
      if (p.flames > 0) kindle(w, foe, 180)
      if (has(w, 'ember-edge')) afflict(foe, 'burning', card(w, 'ember-edge') * 60)
      if (small(w, 'ember') && p.counted % 4 === 0) afflict(foe, 'burning', 90 + 60 * small(w, 'ember'))
      if (small(w, 'chill') && p.counted % 4 === 2) afflict(foe, 'slowed', 60 + 45 * small(w, 'chill'))
      if (has(w, 'frost-edge')) afflict(foe, 'slowed', card(w, 'frost-edge') * 60)
      if (has(w, 'fifth-spark') && ++p.sparks % 5 === 0) {
        const near = living(w).filter((other) => other !== foe && Math.abs(other.x - foe.x) < 360)[0]
        if (near) {
          emit(w, { type: 'burst', kind: 'jump', ...at, face: 1, r: 10, toX: near.x, toY: near.y + tall(near) * 0.6 })
          hurtFoe(w, near, { damage: card(w, 'fifth-spark'), quiet: true })
        }
      }
    }
  }
  const shatters = !quiet && foe.status.frozen > 0 && realm(w, 'kuregumo', 1)
  if (shatters) {
    afflict(foe, 'cracked', CRACKS.lasts)
    shatter(w, foe, { damage: 72, beside: 30 })
    p.cooldowns[1] = Math.max(0, p.cooldowns[1] - 60)
  }
  if (foe.hp <= 0) {
    // The ice may have finished it already
    if (alive(foe) && !(foe.boss && rise(w, foe))) {
      foe.vx = push * 1.6
      if (slash && !quiet) w.hold = Math.max(w.hold, 6)
      beat(w, foe)
    }
    return true
  }
  if (drawn && !light) trigger(foe, 4)
  else if (w.from === 1 || w.from === 2) trigger(foe, 6)
  // Whoever is still running in from out of view gets hurt, but isn't stopped
  if (quiet || foe.state === 'arrive') return true
  // Back on its feet first, whatever happens
  if (foe.state === 'land') return true
  if (foe.state === 'aloft') {
    // Blows of the sword always keep it up, and each use of a technique does once
    if (slash && !light) pop(w, foe, drawn, last && !drawn)
    // One of many just holds it where it is
    else if (slash) Object.assign(foe, { vx: 0, vy: Math.max(foe.vy, 0.9) })
    else if (!slash && !lasting && !stray && w.from !== null && foe.lifted[w.from] !== w.casts) {
      foe.lifted[w.from] = w.casts
      pop(w, foe)
    }
    return true
  }
  if (launch && loose(foe)) {
    toss(w, foe)
    // On the way up, so the petals keep it there
    trigger(foe, PETALS.up)
    return true
  }
  if (foe.type.still || rifting(foe)) return true
  const heavy = slash ? 1 + card(w, 'heavy-hand') : 1
  // Whoever is attacking keeps their footing, above all against plain slashes
  const { footing } = difficulties[w.run.difficulty]
  const set = attacking(foe) && !helpless(foe)
  if (set && footing === 0) return true
  foe.shaken += damage * heavy * (last ? 1.5 : 1) * (set && slash && !drawn ? footing : 1)
  // Whoever has been knocked about for long enough stands firm and strikes back through the blows
  const poise = set ? Math.max(SET, foe.type.poise) : foe.type.poise
  const firm = foe.boss ? poise * (1 + foe.brace * 0.7) : foe.brace >= FIRM ? Infinity : poise
  if (foe.shaken >= firm) {
    foe.shaken = 0
    foe.brace++
    foe.state = 'flinch'
    foe.t = 0
    foe.vx = (push * heavy * 1.3) / foe.type.size
    foe.vy = lift / foe.type.size
    if (foe.y === 0 && foe.vy > 0) foe.y = 0.1
    if (foe.perch !== null) foe.perch = null
  } else if (foe.state !== 'strike') foe.vx += (push * 0.2) / foe.type.size
  return true
}

/** Attacks Divine Protection can keep: the first doubles the player's strength, and each adds as much again. */
const MOST_STORED = 9
/** The least time between two Rimes, however much the frost stops. */
const RIME_REST = 240
/** An attack that the frost stopped brings the next Rime closer. */
export const thaw = ({ player: p }: World) => {
  // Never less than a moment without it
  p.cooldowns[1] = Math.min(p.cooldowns[1], Math.max(RIME_REST, p.cooldowns[1] - 90))
}

/** Ticks after pressing the button in which it parries rather than blocks. */
export const parryLasts = (w: World) => Math.round((PARRY.ticks + (w.player.poise === POISE.most ? PARRY.more : 0)) * (1 + card(w, 'open-palm')))

/** The direction from a place to whoever sent something, or to where they were if they are gone. */
export const towards = (w: World, x: number, y: number, { key, ...at }: Origin) => {
  const foe = w.foes.find((one) => one.key === key && alive(one))
  const [dx, dy] = foe ? [foe.x - x, foe.y + tall(foe) * 0.55 - y] : [at.x - x, at.y - y]
  const far = Math.sqrt(dx * dx + dy * dy)
  return far < 1 ? { x: w.player.face as number, y: 0 } : { x: dx / far, y: dy / far }
}

/** Aka takes an attack in, and remembers whose it was. */
const swallow = (w: World, damage: number, fromX: number, by?: Foe | Shot) => {
  const p = w.player
  // A tide has no one behind it but the boss
  by ??= living(w).find((foe) => foe.boss)
  const origin: Origin = by && 'mine' in by ? (by.home ?? { key: null, x: by.x, y: by.y }) : by ? { key: by.key, x: by.x, y: by.y + tall(by) / 2 } : { key: null, x: fromX, y: p.y + 50 }
  const kept = p.fed.find(({ by: { key, x } }) => (key === null ? origin.key === null && x < p.x === origin.x < p.x : key === origin.key))
  if (kept) kept.damage += damage
  else p.fed.push({ by: origin, damage })
}

/** Turns an attack back on whoever made it. */
const parry = (w: World, by: Foe | Shot | undefined) => {
  const p = w.player
  // Another attack right behind this one can be parried too. What nobody swings, like a tide, is one attack however long it lasts
  p.t = 0
  p.safe = Math.max(p.safe, by ? 14 : PARRY.ticks + PARRY.more + 1)
  steady(w)
  const full = p.poise === POISE.most
  charge(w, (12 + (full ? POISE.gauge : 0)) * (1 + card(w, 'overflow')))
  if (full) p.cooldowns = p.cooldowns.map((c) => Math.max(0, c - POISE.cools)) as [number, number]
  chain(w)
  earn(w, 25)
  w.hold = Math.max(w.hold, 8 + p.poise * 2)
  emit(w, { type: 'burst', kind: 'parry', x: p.x + p.face * 30, y: p.y + 54, face: p.face, r: 70 + p.poise * 30, step: p.poise })
  if (by && 'mine' in by) {
    // Whatever flies goes back to whoever sent it. What comes out of the ground just breaks
    if (!by.vx && !by.vy) by.life = 0
    else {
      const at = towards(w, by.x, by.y, by.home ?? { key: null, x: by.x - by.vx * 10, y: by.y - by.vy * 10 })
      const speed = Math.max(13, Math.sqrt(by.vx * by.vx + by.vy * by.vy) * 1.4)
      Object.assign(by, { mine: true, vx: at.x * speed, vy: at.y * speed, gravity: 0, damage: by.damage * 2, life: 120, struck: [], from: null })
    }
  } else if (by && alive(by) && !by.type.still) {
    by.state = 'flinch'
    by.t = 0
    by.vx = Math.sign(by.x - p.x) * 4
    if (by.perch !== null) by.perch = null
    afflict(by, 'stunned', 70)
    trigger(by, 2)
  }
  borrow(w)
  counter(w)
}

/** One more parry in a row. */
const steady = ({ player: p }: World) => {
  p.poise = Math.min(POISE.most, p.poise + 1)
  p.poiseT = POISE.lasts
}

/** What the cards about parrying do, for a parry and for every technique that swallows or stops an attack. */
const counter = (w: World) => {
  const p = w.player
  p.riposte = 60
  if (has(w, 'second-wind')) heal(w, w.stats.maxHp * card(w, 'second-wind'))
  if (has(w, 'turning-tide')) p.cooldowns = p.cooldowns.map((c) => Math.max(0, c - card(w, 'turning-tide') * 60)) as [number, number]
  if (has(w, 'still-water')) emit(w, { type: 'burst', kind: 'still', x: p.x, y: p.y, face: p.face, r: 0 })
  if (has(w, 'still-water')) for (const foe of living(w)) afflict(foe, 'slowed', card(w, 'still-water') * 60)
  shock(w)
  if (has(w, 'mirror-edge')) emit(w, { type: 'burst', kind: 'mirror', x: p.x, y: p.y + 45, face: p.face, r: 120 })
  if (has(w, 'mirror-edge')) for (const foe of living(w)) if (touches(foe, p.x, p.y + 45, 120, 80)) hurtFoe(w, foe, { damage: card(w, 'mirror-edge'), push: Math.sign(foe.x - p.x) * 5 })
}

/** Ticks between two attacks that a technique stops and that count as parries, so a rain of arrows isn't dozens of them. */
const COUNTER_REST = 24
const stopped = (w: World, fromX: number, by?: Foe | Shot) => {
  const p = w.player
  // The goldfish has a way of its own to turn a blow away
  if (p.guard > 0 && !by && p.countered > 0) return
  if (p.guard > 0) emit(w, { type: 'burst', kind: 'swallow', x: p.x + (fromX < p.x ? -30 : 30), y: p.y + 50, face: fromX < p.x ? -1 : 1, r: 80 })
  else emit(w, { type: 'block', x: p.x + p.face * 26, y: p.y + 54 })
  if (p.countered > 0) return
  p.countered = COUNTER_REST
  steady(w)
  counter(w)
}

/** How close to the stem of the great lily it shields the player, however far it blooms. */
const SHELTER = 210

/** What is left of a blow while Last Call's copies stand, since nobody can tell who is who. */
const DECOYS = 0.8

/** Freezes an enemy's shot where it is. What doesn't fly can't be stopped like that. */
export const ice = (shot: Shot) => {
  if (shot.mine || shot.iced || shot.wait > 0 || (!shot.vx && !shot.vy)) return false
  shot.iced = ICED
  return true
}
/** Ticks it hangs there. */
const ICED = 100

/** The effects that weaken what an enemy does to the player, for the blades that have it. */
const weakens: Partial<Record<Blade, readonly Status[]>> = { kumeyuri: ['drunk'], tobimune: ['marked'], kuregumo: ['soaked', 'drenched', 'zapped', 'frozen'] }
/** How much of a blow is left then. Kuregumo has more ways to do it, and nearly everyone is under one of them. */
const WEAK: Partial<Record<Blade, number>> = { kumeyuri: 0.5, kuregumo: 0.75, tobimune: 0.85, koyoi: 0.75 }
/** Whether White Requiem's flowers are on it, which is what its mark shows. */
const marked = (foe: Foe) => foe.petals > 0 || foe.lilies > 0

/** Share of a charged attack that is left after a hit. */
const CHARGE_KEPT = 2 / 3

/** How much more slashes hurt whoever is caught in Maelstrom. */
const WHIRLED = 1.2

/** What is left of a blow while Pyre Mantle burns. */
const MANTLED = 0.8

/** Hits the player, unless something stops it. Returns whether it was dealt with at all. */
export const hurtPlayer = (w: World, damage: number, fromX: number, by?: Foe | Shot) => {
  const p = w.player
  if (p.state === 'dead' || w.phase !== 'fight') return false
  if (p.guard > 0) {
    // What comes all at once is one attack, just as it is one parry
    if (varied(w, 'enten', 1)) p.stored = p.countered > 0 && p.stored > 0 ? p.stored : Math.min(p.stored + 1, MOST_STORED)
    else swallow(w, damage, fromX, by)
    stopped(w, fromX, by)
    return true
  }
  if (p.rime > 0) {
    thaw(w)
    stopped(w, fromX, by)
    return true
  }
  if (p.safe > 0 || p.mask > 0) {
    if (by && (p.flit > 0 || p.state === 'dash' || p.state === 'slide')) borrow(w)
    return false
  }
  if (p.coil > 0) {
    p.grudge++
    if (IRON[p.tier].heals) heal(w, w.stats.maxHp * IRON[p.tier].heals)
  }
  const tough = (p.boost > 0 ? 1 / p.might : 1) * (breathing(w) ? 0.72 : 1) * (p.coil > 0 ? IRON[p.tier].shell : 1) * (w.run.blade === 'magatsumi' ? 1 - poolShield(w.run.pool) : 1) * (p.flames > 0 ? MANTLED : 1) * (1 - POISE.tough * p.poise)
  if (p.state === 'block') {
    if (p.step === 1 && p.t <= parryLasts(w)) {
      parry(w, by)
      return true
    }
    // Holding the block only helps against what comes from the front, and gives way when too little health is left
    const through = Math.max(1, Math.round(damage * tough * w.stats.taken * (has(w, 'iron-stance') ? Math.max(0.01, 1 - card(w, 'iron-stance')) : 0.3)))
    if ((fromX - p.x) * p.face > -10 && through < w.run.hp) {
      w.run.hp -= through
      w.tookDamage = true
      p.safe = 10
      p.vx = -p.face * 4
      emit(w, { type: 'block', x: p.x + p.face * 24, y: p.y + 54 })
      return true
    }
  }
  const sheltered = w.zones.some((zone) => zone.kind === 'lily' && Math.abs(zone.x - p.x) < SHELTER)
  // Whoever is under the blade's own effects can't put much behind a blow, or behind what they sent before
  const from = by && ('status' in by ? by : w.foes.find(({ key }) => key === by.home?.key))
  const weak = from !== undefined && (w.run.blade === 'koyoi' ? marked(from) : weakens[w.run.blade]?.some((status) => from.status[status] > 0))
  const amount = Math.max(1, Math.round(damage * tough * w.stats.taken * (sheltered ? 0.65 : 1) * (weak ? WEAK[w.run.blade] ?? 1 : 1) * (w.clones.length ? DECOYS : 1) * (p.cloak > 0 && varied(w, 'enten', 2) ? 1.15 : 1)))
  if (p.poise > 0 && --p.poise === 0) p.poiseT = 0
  p.borrowed = 0
  if (blackFire(w)) {
    // It hurts, but it all grows back
    const lost = Math.max(0, Math.min(amount, w.run.hp - 1))
    w.run.hp -= lost
    p.mending += lost
    p.safe = 12
    w.tookDamage = true
    emit(w, { type: 'hurt', x: p.x, y: p.y + 50, amount })
    return true
  }
  w.run.hp = Math.max(0, w.run.hp - amount)
  let safe = 50
  if (w.run.hp === 0) {
    if (p.flames > 0 && p.ashes) {
      p.ashes = false
      w.run.hp = Math.round(w.stats.maxHp / 3)
      emit(w, { type: 'burst', kind: 'flames', x: p.x, y: p.y, face: p.face, r: 200 })
    } else if (has(w, 'iron-will') && !p.will) {
      p.will = true
      w.run.hp = Math.max(1, Math.round(w.stats.maxHp * card(w, 'iron-will')))
      emit(w, { type: 'burst', kind: 'parry', x: p.x, y: p.y + 50, face: p.face, r: 120 })
    } else if (ascended(w) && !p.reborn) {
      p.reborn = true
      w.run.hp = Math.round(w.stats.maxHp * ASCENDED.revives)
      w.hold = 20
      safe = 120
      emit(w, { type: 'burst', kind: 'reborn', x: p.x, y: p.y + 45, face: p.face, r: 260 })
    }
  }
  w.tookDamage = true
  slip(w)
  charge(w, 5, true)
  p.safe = safe
  if (w.run.hp === 0) p.echo = 0
  p.sprint = 0
  // Whoever is gathering strength stands through it, but loses some
  if (w.run.hp > 0 && p.state === 'charge') p.charge = Math.floor(p.charge * CHARGE_KEPT)
  // It hurts, but a technique or a charged cut that has begun is seen through
  else if (w.run.hp === 0 || (p.state !== 'cast' && p.state !== 'draw' && !(imbued(w, 'koyoi') && varied(w, 'koyoi', 0)))) {
    p.state = w.run.hp > 0 ? 'hurt' : 'dead'
    p.t = 0
    p.vx = (p.x < fromX ? -1 : 1) * 5
    p.vy = 5
    if (p.y === 0) p.y = 0.1
  }
  w.hold = Math.max(w.hold, 5)
  emit(w, { type: 'hurt', x: p.x, y: p.y + 50, amount })
  if (w.run.hp > 0) shock(w)
  if (has(w, 'thorn-guard') && w.run.hp > 0) {
    emit(w, { type: 'burst', kind: 'thorn', x: p.x, y: p.y + 45, face: p.face, r: 130 })
    for (const foe of living(w)) if (touches(foe, p.x, p.y + 45, 130, 90)) hurtFoe(w, foe, { damage: card(w, 'thorn-guard'), push: Math.sign(foe.x - p.x) * 8, lift: 4 })
  }
  return true
}

export const addShot = (w: World, shot: Partial<Shot> & Pick<Shot, 'kind' | 'mine' | 'x' | 'y' | 'damage'>) =>
  void w.shots.push({ key: w.nextKey++, vx: 0, vy: 0, w: 14, h: 14, gravity: 0, life: 200, wait: 0, pierce: false, struck: [], from: w.from, ...(shot.mine && w.from !== null && { volley: w.player.volleys[w.from] }), ...(!shot.mine && { home: { key: w.by, x: shot.x, y: shot.y } }), ...(!shot.mine && shot.kind === 'arrow' && isGrand(w) && { grand: true }), ...shot })

/** Whether whoever is acting now is a boss or one of the rare enemies, whose arrows can't be broken. */
const isGrand = (w: World) => w.foes.some(({ key, boss, type }) => key === w.by && (boss || type.name !== undefined))


export const addZone = (w: World, zone: Omit<Zone, 'key' | 't' | 'from'>) => void w.zones.push({ key: w.nextKey++, t: 0, from: w.from, ...zone })

/** Whether both the player's own strength and their techniques recover faster through the combo. */
export const flow = (w: World) => 1 + card(w, 'momentum') * rankOf(w.combo)
