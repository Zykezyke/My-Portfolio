import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { bladeNames, type Blade } from '../../src/content/sections'
import { power, turned, wave } from '../../src/features/game/rules/steady'
import { keepBest, loadBestTape, markPosted, saveRun, tapeFor } from '../../src/features/game/saves'
import { MAX_TICKS, parseTape, replay, rewound, RULES, startTape, ticksIn, turnTape, type Tape } from '../../src/features/game/sim/tape'
import { startRun } from '../../src/features/game/sim/world'
import { playTape } from '../support/bot'

const blades = Object.keys(bladeNames) as Blade[]
const copy = (tape: Tape) => structuredClone(tape)

// Whole runs are played here, which takes a while on a busy machine
describe('a tape', { timeout: 30_000 }, () => {
  let played: ReturnType<typeof playTape>
  beforeAll(() => {
    played = playTape('enten', 4242)
  })

  it.each(blades)('%s: plays back to the same run, also after being sent as JSON', (blade) => {
    const { run, tape } = playTape(blade, 78)
    expect(ticksIn(tape)).toBeLessThan(MAX_TICKS)
    expect(replay(parseTape(JSON.parse(JSON.stringify(tape)))!)).toEqual(run)
  })

  it('keeps a forged blade’s head start', () => {
    const { run, tape } = playTape('koyoi', 77, 0.6, true)
    expect(replay(parseTape(JSON.parse(JSON.stringify(tape)))!)).toEqual(run)
    expect(replay({ ...tape, forged: false })?.score).not.toBe(run.score)
    expect(parseTape({ ...tape, forged: undefined })).toBeNull()
  })

  it('is replayed on the difficulty it was played on', () => {
    const { run, tape } = playTape('enten', 31, 0.6, false, 'fierce')
    expect(replay(parseTape(JSON.parse(JSON.stringify(tape)))!)).toEqual(run)
    expect(replay({ ...tape, difficulty: 'calm' })?.score).not.toBe(run.score)
    expect(parseTape({ ...tape, difficulty: 'easy' })).toBeNull()
  })

  it('is refused when the ending is missing, or something follows it', () => {
    const short = copy(played.tape)
    short.levels.at(-1)!.keys.splice(-2)
    expect(replay(short)).toBeNull()
    const long = copy(played.tape)
    long.levels.at(-1)!.keys.push(0, 5)
    expect(replay(long)).toBeNull()
    const skipped = copy(played.tape)
    skipped.levels.splice(1, 1)
    expect(replay(skipped)?.score).not.toBe(played.run.score)
  })

  it('is refused under other rules, or when it is too long to check', () => {
    expect(replay({ ...played.tape, rules: RULES + 1 })).toBeNull()
    const idle = { ...played.tape, levels: [{ keys: [0, MAX_TICKS, 1, 1] }] }
    expect(ticksIn(idle)).toBeGreaterThan(MAX_TICKS)
    expect(replay(idle)).toBeNull()
  })

  it('must have the right shape', () => {
    const { tape } = played
    for (const bad of [
      null, 7, {}, { ...tape, blade: 'toString' }, { ...tape, seed: 1.5 }, { ...tape, seed: 2 ** 31 }, { ...tape, levels: [] }, { ...tape, levels: [null] },
      { ...tape, levels: [{ keys: [1] }] }, { ...tape, levels: [{ keys: [2048, 1] }] }, { ...tape, levels: [{ keys: [1, 0] }] }, { ...tape, levels: [{ keys: [1, -5] }] },
{ ...tape, levels: [{ keys: [1, 1], done: [] }] }, { ...tape, levels: [{ keys: [1, 1] }, { keys: [] }] },
      ...[[['card', 5, -1]], [['card', 0]], [['deal', 5]], [['train', 0]], [['cheat', 1]], 7].map((done) => ({ ...tape, levels: [{ keys: [1, 1], done }, { keys: [] }] })),
    ])
      expect(parseTape(bad), JSON.stringify(bad)?.slice(0, 80)).toBeNull()
  })

  it('needs new rules whenever fights play out differently', () => {
    // If this fails, the change affects fights: raise RULES in tape.ts, then update the numbers.
    const results = Object.fromEntries(blades.map((blade) => [blade, playTape(blade, 5).run.score]))
    expect({ RULES, ...results }).toMatchInlineSnapshot(`
      {
        "RULES": 20,
        "enten": 2504423,
        "koyoi": 3271078,
        "kumeyuri": 320291,
        "kuregumo": 284169,
        "magatsumi": 3552136,
        "tobimune": 297213,
      }
    `)
  })
})

describe('what is kept for the leaderboard', () => {
  afterEach(() => localStorage.clear())

  it('continues the tape of the saved run, and no other', () => {
    const run = startRun('koyoi', 3)
    const tape = turnTape(startTape(run), [['deal', 1], ['card', 1, -1]])
    const next = { ...run, level: 2, ticks: 900 }
    saveRun(next, tape)
    expect(tapeFor(next)).toEqual(rewound(tape))
    expect(tapeFor({ ...next, seed: 4 })).toBeNull()
    expect(tapeFor({ ...next, level: 3 })).toBeNull()
    saveRun(next)
    expect(tapeFor(next)).toBeNull()
    expect(tapeFor(run)).toEqual(startTape(run))
  })

  it('keeps the best run’s tape until it is posted', () => {
    const tape = startTape(startRun('enten', 9))
    keepBest({ score: 50, level: 2, blade: 'enten' }, tape)
    keepBest({ score: 40, level: 2, blade: 'enten' }, startTape(startRun('enten', 10)))
    expect(loadBestTape()?.seed).toBe(9)
    markPosted(startTape(startRun('enten', 10)))
    expect(loadBestTape()).not.toBeNull()
    markPosted(tape)
    expect(loadBestTape()).toBeNull()
  })
})

describe('the steady sums', () => {
  it('match the real ones closely', () => {
    for (const n of [0, 1, 7, 40]) expect(power(0.91, n)).toBeCloseTo(0.91 ** n, 12)
    for (let x = 0; x < 20; x += 0.7) expect(Math.abs(wave(x) - Math.sin(x))).toBeLessThan(0.06)
    for (const a of [-0.98, -0.2, 0, 0.5, 0.98]) {
      expect(turned(1, 0, a).x).toBeCloseTo(Math.cos(a), 4)
      expect(turned(1, 0, a).y).toBeCloseTo(Math.sin(a), 4)
    }
  })
})
