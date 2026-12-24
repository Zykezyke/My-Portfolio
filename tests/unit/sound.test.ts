import { beforeEach, expect, test, vi } from 'vitest'
import { guide } from '../support/soundGuide'

const load = () => import('../../src/sound/sound')

beforeEach(() => {
  localStorage.clear()
  vi.resetModules()
})

test('sound is off until it is turned on, and the choice is kept', async () => {
  const first = await load()
  expect(first.soundIsOn()).toBe(false)
  await first.setSound(true)
  vi.resetModules()
  const second = await load()
  expect(second.soundIsOn()).toBe(true)
  await second.setSound(false)
  vi.resetModules()
  expect((await load()).soundIsOn()).toBe(false)
})

test('listeners hear about changes until they stop listening', async () => {
  const { onSound, setSound } = await load()
  const listen = vi.fn()
  const stop = onSound(listen)
  await setSound(true)
  stop()
  await setSound(false)
  expect(listen).toHaveBeenCalledTimes(1)
})

test('playing is harmless while sound is off or the browser has none', async () => {
  const { play, setAmbience, setSound } = await load()
  const cue = vi.fn()
  play(cue)
  await setSound(true)
  play(cue)
  setAmbience('enten')
  setAmbience(null)
  expect(cue).not.toHaveBeenCalled()
})

test('a page can have a switch of its own, apart from the rest of the site', async () => {
  const site = await load()
  await site.setSound(false)
  site.ownSwitch('trial-sound', true)
  expect(site.soundIsOn()).toBe(true)
  await site.setSound(false)
  site.ownSwitch('trial-sound', true)
  expect(site.soundIsOn()).toBe(false)
  await site.setSound(true)
  vi.resetModules()
  // The rest of the site is still off
  expect((await load()).soundIsOn()).toBe(false)
})

test('files play once loaded, and never twice at the same moment', async () => {
  const { createRecordings } = await import('../../src/sound/recordings')
  const starts: number[] = []
  const node = { connect: (to: unknown) => to, gain: { value: 1 } }
  const ctx = { createGain: () => node, createBufferSource: () => ({ ...node, start: (at: number) => starts.push(at) }), decodeAudioData: async () => ({ duration: 1 }) }
  vi.stubGlobal('fetch', vi.fn(async () => new Response(new ArrayBuffer(8))))
  const { load, recording, loop } = createRecordings(ctx as unknown as AudioContext, node as unknown as AudioNode, { hit: '/hit.mp3' })
  expect(recording('hit', 1)).toBe(false)
  await load('hit')
  expect(recording('hit', 1)).toBe(true)
  expect(recording('hit', 1.01)).toBe(true)
  expect(recording('hit', 1.2)).toBe(true)
  expect(starts).toEqual([1, 1.2])
  expect(recording('none', 1)).toBe(false)
  expect(loop('none', node as unknown as AudioNode)).toBeNull()
  expect(fetch).toHaveBeenCalledTimes(1)
  vi.unstubAllGlobals()
})

test('loops repeat over whole seconds', async () => {
  const { loopOf } = await import('../../src/sound/recordings')
  expect(loopOf(30.55)).toEqual([0.1, 30.1])
  expect(loopOf(30)).toEqual([0, 30])
})

test('every file has a name the sound guide lists', async () => {
  const { urls } = await import('../../src/sound/recordings')
  expect(Object.keys(urls).filter((name) => !guide.includes(name))).toEqual([])
})

test('the game asks for the technique and card files by the guide’s names', async () => {
  const { techniqueFile, cardFiles } = await import('../../src/features/game/sounds')
  const { kits } = await import('../../src/features/game/rules/blades')
  const { kitWith, realmsOf, slotOf } = await import('../../src/features/game/rules/realms')
  const { techniqueCards } = await import('../../src/features/game/rules/cards')
  const blades = Object.keys(kits) as (keyof typeof kits)[]
  const names = blades.flatMap((blade) => [
    ...kits[blade].abilities.map((ability) => techniqueFile(blade, ability)),
    ...realmsOf(blade).map((id) => techniqueFile(blade, kitWith(blade, [id]).abilities[slotOf(id)])),
  ])
  expect([...names].sort()).toEqual(guide.filter((name) => /^(enten|kuregumo|tobimune|magatsumi|koyoi|kumeyuri)-(?!loop)/.test(name)).sort())
  const cards = Object.keys(techniqueCards).map((id) => cardFiles({ type: 'technique', id: id as keyof typeof techniqueCards })[0]!)
  expect(guide.filter((name) => name.startsWith('card-') && !cards.includes(name))).toEqual([])
})
