import { chargeOf } from '../rules/charge.ts'
import { slashLevel } from '../rules/growth.ts'
import { bossPlan, COOLS, crowds, crowdSize, GATHERS, GAUGE, GOAL, lessonPlan, lessons, TAMED, type Lesson } from '../rules/lessons.ts'
import { bounds, gateOpen, isSealed, living, tall } from './combat.ts'
import { addFoe, haste } from './foes.ts'
import { ALL_BUTTONS, DOWN, JUMP, LEFT, RIGHT, SLASH, UP, type Foe, type Run, type World } from './types.ts'
import { createWorld, startRun, step } from './world.ts'

/* The tutorial. It plays the same fight as a run, but decides what happens in it: every lesson shows
   something, stops time until the right button is pressed, and then waits until the player has done it often
   enough. At the end come a crowd and a boss, by the usual rules. Nothing in here can change a real run. */

export type Part = 'lessons' | 'crowd' | 'boss'
/** `ask` is when time stands still. */
export type CoachStage = 'scene' | 'ask' | 'practice' | 'done'

/** What the page shows about the tutorial. */
export interface Guide {
  part: Part
  stage: CoachStage
  /** The place of the lesson in `lessons`. */
  lesson: number
  title: string
  text: string
  /** The buttons to press now, and those that do something yet. */
  press: number
  open: number
  count: number
  goal: number
}

/** Ticks before a lesson's scene begins, for which its praise stays, and before a prompt can be answered, so that nobody mashes past it. */
const SETTLES = 24
const PRAISES = 70
const READS = 20
/** Units walked that count once. */
const STRIDE = 150

export interface Coach {
  /** Which part the next `open` begins. */
  turnTo: (part: Part) => void
  open: (run: Run) => World
  step: (w: World, held: number) => void
  /** How much faster than usual a charge gathers right now. */
  gathers: () => number
}

/** The run a part of the tutorial is played with. Always the same blade, and gentle enemies. */
export const tutorialRun = (seed: number): Run => ({
  ...startRun('enten', seed, false, 'calm'),
  // Never enough for a level, or a card that nobody deals here
  exp: -Infinity,
})

const openTo = (lesson: number) => lessons.slice(0, lesson + 1).reduce((all, { press }) => all | press, 0)
const boss: Record<'usual' | 'sealed' | 'tide', string> = {
  usual: 'Watch for the red, and strike once an attack is over.',
  sealed: 'Something protects it. Follow the gold arrows, and break what it is tied to.',
  tide: 'The whole ground is about to burn. Climb a ledge!',
}

export const createCoach = (first: Part, onGuide: (guide: Guide) => void): Coach => {
  let part = first
  let at = 0
  let stage: CoachStage = 'scene'
  /** Ticks in this stage. */
  let t = 0
  let count = 0
  /** The held buttons of the last tick, whether or not the fight saw them. */
  let was = 0
  let walked = 0
  let swallowed = false
  let told = ''
  const crowdAsks = { title: 'Now for real', text: 'A crowd is coming. It can hurt you, and your cooldowns and charges take as long as usual again. Press [slash] when you are ready.' }

  const enter = (next: CoachStage) => {
    stage = next
    t = 0
  }

  const guide = (w: World): Guide => {
    const base = { part, stage, lesson: at, goal: GOAL, count }
    if (part === 'boss') {
      const text = w.zones.some(({ kind }) => kind === 'tide') ? boss.tide : w.foes.some((foe) => isSealed(w, foe)) ? boss.sealed : boss.usual
      return { ...base, stage: 'practice', title: 'The last lesson', text, press: 0, open: ALL_BUTTONS }
    }
    if (part === 'crowd') {
      if (stage !== 'practice') return { ...base, ...crowdAsks, press: stage === 'ask' ? SLASH : 0, open: ALL_BUTTONS }
      if (gateOpen(w)) return { ...base, title: 'The gate is open', text: 'Every level ends like this. Run [right], all the way into the gate.', press: RIGHT, open: ALL_BUTTONS, count: crowdSize, goal: crowdSize }
      const waiting = crowds.slice(w.wave + 1).flat().length
      return { ...base, title: 'The crowd', text: 'Use everything you have learned.', press: 0, open: ALL_BUTTONS, count: crowdSize - waiting - living(w).length, goal: crowdSize }
    }
    const lesson = lessons[at]!
    const charging = lesson.id === 'charge' && stage === 'practice' && w.player.state === 'charge'
    const text = stage === 'ask' ? lesson.ask : charging ? (isFull(w) ? 'Full. Let go!' : 'Keep holding [slash].') : lesson.hint
    return { ...base, title: lesson.title, text, press: stage === 'ask' || stage === 'practice' ? lesson.press : 0, open: openTo(at) }
  }
  const tell = (w: World) => {
    const now = guide(w)
    const key = JSON.stringify(now)
    if (key === told) return
    told = key
    onGuide(now)
  }

  /** Whether the scene has shown what it is there for. Says what the fighter does until then, too. */
  const show = (w: World, lesson: Lesson): number | 'stop' => {
    const p = w.player
    const near = living(w).filter(({ state }) => state !== 'arrive').sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0]
    const now = t - SETTLES
    // Everyone finishes what they were doing first
    if (now < 0 || (now === 0 && (p.state !== 'free' || p.y > 0))) {
      if (now === 0) t--
      return 0
    }
    if (near && lesson.scene !== 'sprint') p.face = near.x < p.x ? -1 : 1
    const inside = p.x < (bounds(w).left + bounds(w).right) / 2 ? RIGHT : LEFT
    switch (lesson.scene) {
      case 'look':
        return now > 30 ? 'stop' : 0
      case 'sprint':
        // Two taps and a run, then a moment to stand still again. Which way is settled by the first
        if (now === 0) walked = inside
        return now > 80 ? 'stop' : now < 4 || (now > 8 && now < 52) ? walked : 0
      case 'leap':
        return p.y > 60 && p.vy < 1 ? 'stop' : now > 10 ? JUMP : 0
      case 'near':
        return near && Math.abs(near.x - p.x) < 80 && near.state === 'walk' ? 'stop' : 0
      case 'strike': {
        const foe = living(w).find((one) => one.state === 'windup' && Math.abs(one.x - p.x) < 82 && landsIn(w, one) <= lesson.early!)
        if (!foe) return 0
        p.face = foe.x < p.x ? -1 : 1
        return 'stop'
      }
      case 'fill':
        p.gauge = Math.min(100, p.gauge + 1.5)
        return p.gauge === 100 && near ? 'stop' : 0
    }
  }

  /** How often what is being taught was done on this tick. */
  const counts = (w: World, lesson: Lesson) => {
    const p = w.player
    const any = (test: (event: World['events'][number]) => boolean) => (w.events.some(test) ? 1 : 0)
    switch (lesson.id) {
      case 'move':
        walked += p.y === 0 ? Math.abs(p.vx) : 0
        if (walked < STRIDE) return 0
        walked = 0
        return 1
      case 'sprint':
        return any(({ type }) => type === 'sprint')
      case 'jump':
        return any((event) => event.type === 'jump' && !event.big)
      case 'double':
        return any((event) => event.type === 'jump' && event.big === true)
      case 'slash':
        return any((event) => event.type === 'hit' && event.slash)
      case 'launch':
        return any(({ type }) => type === 'launch')
      case 'slam':
        return any((event) => event.type === 'burst' && event.kind === 'plunge')
      case 'charge':
        return any((event) => event.type === 'draw' && event.force === 1)
      case 'dash':
        // Only away from something
        return any(({ type }) => type === 'dash' || type === 'slide') && living(w).some(({ state }) => state === 'windup' || state === 'strike') ? 1 : 0
      case 'block':
        // A parry is a block and better
        return any((event) => event.type === 'block' || (event.type === 'burst' && event.kind === 'parry'))
      case 'parry':
        return any((event) => event.type === 'burst' && event.kind === 'parry')
      case 'primary':
        return any((event) => event.type === 'cast' && event.slot === 0)
      case 'secondary':
        // Once each time, however much it swallows
        if (any((event) => event.type === 'cast' && event.slot === 1)) swallowed = false
        if (swallowed || !any((event) => event.type === 'burst' && event.kind === 'swallow')) return 0
        swallowed = true
        return 1
      case 'special':
        return any((event) => event.type === 'cast' && event.slot === 2)
    }
  }

  /** Keeps as many enemies on the field as the lesson needs, and holds back those that aren't meant to attack. */
  const attend = (w: World, { foes, fierce }: Lesson) => {
    const { left, right } = bounds(w)
    const p = w.player
    const here = living(w)
    for (const foe of here.slice(foes)) dismiss(w, foe)
    for (let i = here.length; i < foes; i++) {
      // All from the side with more room, one behind the other
      const way = p.x < (left + right) / 2 ? 1 : -1
      const foe = addFoe(w, 'blade', p.x + way * (300 + i * 55))
      foe.maxHp = foe.hp = 260
    }
    for (const foe of living(w)) {
      foe.hp = Math.min(foe.maxHp, foe.hp + 1)
      // Nobody has to wait long for the next attack
      if (fierce) foe.rest = Math.min(foe.rest, 30)
      else {
        foe.rest = Math.max(foe.rest, 40)
        if (foe.state === 'windup') Object.assign(foe, { state: 'walk', t: 0 })
      }
    }
  }

  /** What makes the lessons easy: nothing hurts, and nothing takes long to come back. */
  const spare = (w: World, lesson: Lesson) => {
    const p = w.player
    w.run.hp = w.stats.maxHp
    if (p.state === 'hurt') Object.assign(p, { state: 'free', t: 0, vx: 0, vy: 0, dragged: 0, safe: 14 })
    // It glances off, and says so
    w.events = w.events.map((event) => (event.type === 'hurt' ? { type: 'block', x: event.x, y: event.y } : event))
    p.cooldowns = p.cooldowns.map((left) => Math.min(left, COOLS)) as [number, number]
    p.dashRest = Math.min(p.dashRest, COOLS)
    p.parryRest = Math.min(p.parryRest, 6)
    // The last bit is left to the fight, which then shows that it is full
    if (p.state === 'charge') p.charge = Math.max(p.charge, Math.min(fullAt(w) - 1, p.charge + GATHERS - 1))
    if (lesson.id !== 'special') p.gauge = 0
    else if (stage === 'practice' && w.events.some((event) => event.type === 'hit' && event.slash)) p.gauge = Math.min(100, p.gauge + GAUGE)
  }

  const teach = (w: World, held: number) => {
    const lesson = lessons[at]!
    // Keeps the fight from ever counting as won
    w.phaseT = 0
    if (stage === 'scene') {
      const does = show(w, lesson)
      if (does === 'stop') {
        enter('ask')
        w.events = []
        return
      }
      step(w, does)
      spare(w, lesson)
      attend(w, lesson)
      return
    }
    step(w, held & openTo(at))
    if (stage === 'practice') count = Math.min(GOAL, count + counts(w, lesson))
    spare(w, lesson)
    attend(w, lesson)
    if (stage === 'practice' && count === GOAL) enter('done')
    else if (stage === 'done' && t > PRAISES) {
      if (at === lessons.length - 1) {
        for (const foe of living(w)) dismiss(w, foe)
        part = 'crowd'
      } else at++
      count = walked = 0
      enter('scene')
    }
  }

  const meet = (w: World, held: number) => {
    const p = w.player
    if (stage === 'scene') {
      w.phaseT = 0
      step(w, 0)
      w.run.hp = w.stats.maxHp
      if (t > PRAISES && p.state === 'free' && p.y === 0) enter('ask')
      return
    }
    step(w, held)
  }

  /** Time stands still until the buttons asked for are pressed afresh. */
  const wait = (w: World, held: number) => {
    w.events = []
    const { press, any } = part === 'lessons' ? lessons[at]! : { press: SLASH, any: undefined }
    const fresh = held & ~was & press
    if (t < READS || !fresh || (!any && (held & press) !== press)) return
    // Up and down only aim, so they may have been held for longer
    if (!any && !(fresh & ~(UP | DOWN)) && press & ~(UP | DOWN)) return
    // The fight takes it as a new press
    w.held &= ~press
    walked = 0
    swallowed = false
    enter('practice')
    if (part === 'lessons') return teach(w, held)
    Object.assign(w, { wave: -1, phaseT: 0, combo: 0, tookDamage: false })
    w.plan.stretches[0]!.waves = crowds.map((wave) => [...wave])
    Object.assign(w.player, { cooldowns: [0, 0], gauge: 50 })
  }

  return {
    turnTo: (next) => {
      part = next
    },
    open: (run) => {
      const plan = structuredClone(part === 'boss' ? bossPlan : lessonPlan)
      // Drawn before anyone comes, so that nobody's arrival causes a hitch
      if (part !== 'boss') plan.stretches[0]!.waves = crowds.map((wave) => [...wave])
      const w = createWorld(run, plan)
      if (part === 'boss') {
        for (const foe of w.foes) Object.assign(foe, { hp: Math.round(foe.maxHp * TAMED.hp), maxHp: Math.round(foe.maxHp * TAMED.hp), strength: foe.strength * TAMED.strength })
        w.player.gauge = 50
      } else w.player.x = plan.wide / 2
      at = count = walked = was = 0
      told = ''
      enter('scene')
      tell(w)
      return w
    },
    step: (w, held) => {
      if (stage !== 'ask') was = 0
      t++
      if (part === 'boss') {
        step(w, held)
        // Once is enough to learn how it works
        for (const foe of w.foes) if (foe.boss && foe.sealed >= TAMED.seals) foe.sealed = 99
      } else if (stage === 'ask') wait(w, held)
      else if (part === 'lessons') teach(w, held)
      else meet(w, held)
      was = held
      tell(w)
    },
    gathers: () => (part === 'lessons' ? GATHERS : 1),
  }
}

const fullAt = ({ run }: World) => chargeOf(run.blade, slashLevel(run.grade), run.evo).ticks
const isFull = (w: World) => w.player.charge >= fullAt(w)
/** Ticks until the attack being drawn back lands. */
const landsIn = (w: World, foe: Foe) => foe.moves[foe.move]!.windup * haste(w, foe) - foe.t

const dismiss = (w: World, foe: Foe) => {
  foe.state = 'dead'
  foe.t = 0
  w.events.push({ type: 'beaten', x: foe.x, y: foe.y + tall(foe) / 2, key: foe.key })
}
