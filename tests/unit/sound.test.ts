import { beforeEach, expect, test, vi } from 'vitest'
import { guide } from '../support/soundGuide'

const load = () => import('../../src/sound/sound')

beforeEach(() => {
  localStorage.clear()
  vi.resetModules()
})

test('sound is on until it is turned off, and the choice is kept', async () => {
  const first = await load()
  expect(first.soundIsOn()).toBe(true)
  await first.setSound(false)
  vi.resetModules()
  const second = await load()
  expect(second.soundIsOn()).toBe(false)
  await second.setSound(true)
  vi.resetModules()
  expect((await load()).soundIsOn()).toBe(true)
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
  const ctx = { currentTime: 0, createGain: () => node, createBufferSource: () => ({ ...node, start: (at: number) => starts.push(at) }), decodeAudioData: async () => ({ duration: 1 }) }
  vi.stubGlobal('fetch', vi.fn(async () => new Response(new ArrayBuffer(8))))
  const { load, recording, loop } = createRecordings(ctx as unknown as AudioContext, node as unknown as AudioNode, { reward: '/reward.mp3' })
  expect(recording('reward', 1)).toBe(false)
  await load('reward')
  expect(recording('reward', 1)).toBe(true)
  expect(recording('reward', 1.01)).toBe(true)
  expect(recording('reward', 1.2)).toBe(true)
  expect(starts).toEqual([1, 1.2])
  expect(recording('none', 1)).toBe(false)
  expect(loop('none', node as unknown as AudioNode)).toBeNull()
  expect(fetch).toHaveBeenCalledTimes(1)
  vi.unstubAllGlobals()
})

test('of the loops that have stopped, only the latest is kept', async () => {
  const { createRecordings } = await import('../../src/sound/recordings')
  const node = { connect: (to: unknown) => to, gain: { value: 1 } }
  const decodeAudioData = vi.fn(async () => ({ duration: 30.5 }))
  const ctx = { currentTime: 0, createGain: () => node, createBufferSource: () => ({ ...node, start: () => {}, stop: () => {} }), decodeAudioData }
  vi.stubGlobal('fetch', vi.fn(async () => new Response(new ArrayBuffer(8))))
  const names = ['a-loop', 'b-loop-2', 'c-loop', 'd-linger']
  const { load, loop } = createRecordings(ctx as unknown as AudioContext, node as unknown as AudioNode, Object.fromEntries(names.map((name) => [name, `/${name}.mp3`])))
  const into = node as unknown as AudioNode
  const hear = async (name: string) => {
    const stop = loop(name, into)!
    await load(name)
    return stop
  }
  const [a, again] = [await hear('a-loop'), await hear('a-loop')]
  a()
  // Stopping twice counts once
  a()
  for (const name of names.slice(1)) (await hear(name))()
  expect(decodeAudioData).toHaveBeenCalledTimes(4)
  // Still playing, the latest to stop, and one that isn't music
  for (const name of ['a-loop', 'c-loop', 'd-linger']) await load(name)
  expect(decodeAudioData).toHaveBeenCalledTimes(4)
  await load('b-loop-2')
  expect(decodeAudioData).toHaveBeenCalledTimes(5)
  again()
  vi.unstubAllGlobals()
})

test('nothing is waited for that will not be heard', async () => {
  const { setSound, whenLoaded } = await load()
  // No sound in this browser
  await whenLoaded(['enten'])
  await setSound(false)
  await whenLoaded(['enten'])
})

test('loops repeat over whole seconds', async () => {
  const { loopOf } = await import('../../src/sound/recordings')
  expect(loopOf(30.55)).toEqual([0.1, 30.1])
  expect(loopOf(30)).toEqual([0, 30])
})

test('every file has a name the sound guide lists', async () => {
  const { urls } = await import('../../src/sound/recordings')
  const { lingers } = await import('../../src/features/game/sounds')
  // The guide's owner asked for these after writing it
  const fights = [
    ...['trial-loop-2', 'trial-loop-3', 'trial-loop-4', 'boss-loop', 'boss-loop-2', 'shadow-loop', 'shadow-loop-2', 'shadow-loop-3', 'meadow-loop'],
    ...['foe-swing', 'foe-shoot', 'foe-cast', 'foe-wisp', 'foe-rush', 'shield-clang', 'shield-break', 'banner', 'elite-arrive'],
    ...['juggle-launch', 'juggle-fall', 'arrow-snap'],
    ...['pogo', 'sprint', 'level-up', 'train', 'rank-e', 'rank-d', 'rank-c', 'rank-b', 'rank-a', 'combo-lost'],
    ...['encore', 'momentum', 'long-breath', 'unbroken', 'fever-pitch', 'grand-finale', 'applause'].map((card) => `card-${card}`),
    ...['boss-intro', 'seal-up', 'seal-break', 'boss-rise'],
    ...['intro', 'butterfly', 'draw', 'grasp', 'needle', 'swarm', 'snare', 'flutter', 'garden', 'gale', 'storm', 'stance', 'harvest', 'coil', 'crimson', 'eclosion', 'eclosion-cut', 'eclosion-sheath', 'eclosion-after', 'omen'].map((move) => `shadow-${move}`),
  ]
  const grown = ['magatsumi-tonbo-1', 'magatsumi-tonbo-3', 'magatsumi-mukade-1', 'magatsumi-mukade-3', 'magatsumi-coil', 'magatsumi-coil-2', 'magatsumi-coil-3', 'magatsumi-iron', 'magatsumi-eclosion', 'magatsumi-eclosion-cut', 'magatsumi-eclosion-sheath', 'magatsumi-eclosion-after', 'garden-open', 'garden-close', 'garden-evolve', 'garden-reborn', 'zap', 'charge-gather', 'charge-gather-quick', 'charge-gather-snap', 'charge-home', 'charge-full', 'charge-draw', 'charge-flash', 'charge-slice', 'charge-flesh', 'charge-flesh-2', 'charge-flesh-3', 'parry-2', 'parry-3', 'enten-aka-parry']
  // In place of what the game used to make in the browser, and for cards that shared one sound
  const last = [
    ...['jump', 'jump-air', 'ward', 'block', 'warn', 'beaten', 'beaten-boss', 'clear', 'gift-heal', 'gift-gauge', 'gift-might', 'tide', 'steam', 'thorn', 'cinder'],
    ...['enten-shoal', 'enten-return', 'enten-unleash', 'kuregumo-bolt', 'tobimune-crow', 'tobimune-rebirth', 'tobimune-ashes', 'magatsumi-lash', 'magatsumi-erupt', 'koyoi-lily', 'koyoi-petals', 'koyoi-bloom', 'koyoi-union', 'kumeyuri-round'],
    ...['vigor', 'edge', 'stride', 'mend', 'guard', 'focus', 'long-cut', 'echo', 'second-step', 'overflow', 'open-palm', 'swallow-cut', 'back-cut', 'open-sleeve'].map((card) => `card-${card}`),
  ]
  const later = [...lingers, 'trial-opening', ...fights, ...grown, ...last]
  expect(Object.keys(urls).filter((name) => !guide.includes(name) && !later.includes(name))).toEqual([])
  expect([...guide, ...later].filter((name) => !(name in urls))).toEqual([])
  const { moments } = await import('../../src/sound/moments')
  expect(Object.keys(moments).filter((name) => !(name in urls))).toEqual([])
})

test('everything the game can ask for has a file, and is loaded before the fight', async () => {
  const { urls } = await import('../../src/sound/recordings')
  const { cardFiles, effectOf, fightFiles } = await import('../../src/features/game/sounds')
  const { kitWith, realmsOf } = await import('../../src/features/game/rules/realms')
  const { statIds, techniqueCardIds } = await import('../../src/features/game/rules/cards')
  const { bladeNames } = await import('../../src/content/sections')
  const kinds = ['gift', 'land', 'plunge', 'tide', 'steam', 'thorn', 'cinder', 'shoal', 'boost', 'aka', 'bolt', 'crow', 'flames', 'ashes', 'mukade', 'erupt', 'lily', 'call', 'haze'] as const
  const heard = new Set<string>()
  const loaded = new Set<string>()
  for (const blade of Object.keys(bladeNames) as (keyof typeof bladeNames)[]) {
    for (const realms of [[], ...realmsOf(blade).map((id) => [id])]) {
      for (const level of [1, 10]) for (const file of fightFiles({ blade, realms, level })) loaded.add(file)
      for (const kind of kinds) for (const r of [0, 1, 2]) heard.add(effectOf(kind, r, kitWith(blade, realms))?.[0] ?? 'thud')
    }
  }
  expect([...heard].filter((name) => !loaded.has(name))).toEqual([])
  expect([...loaded].filter((name) => !(name in urls))).toEqual([])
  const cards = [...statIds.map((id) => ({ type: 'stat' as const, id })), ...techniqueCardIds.map((id) => ({ type: 'technique' as const, id }))]
  // Each has a sound of its own, not only the one they fall back on
  expect(cards.map((card) => cardFiles(card)[0]!).filter((name) => !(name in urls))).toEqual([])
})

test('a file starts early enough to land on time, or partway in when there is no time', async () => {
  const { createRecordings } = await import('../../src/sound/recordings')
  const starts: number[][] = []
  const gain = { value: 1, setValueAtTime: () => {}, linearRampToValueAtTime: () => {} }
  const node = { connect: (to: unknown) => to, gain }
  const ctx = { currentTime: 5, createGain: () => node, createBufferSource: () => ({ ...node, start: (at: number, from: number) => starts.push([at, from]) }), decodeAudioData: async () => ({ duration: 1 }) }
  vi.stubGlobal('fetch', vi.fn(async () => new Response(new ArrayBuffer(8))))
  const { load, recording } = createRecordings(ctx as unknown as AudioContext, node as unknown as AudioNode, { quench: '/quench.mp3' })
  await load('quench')
  // It lands 0.15 seconds in
  recording('quench', 6)
  recording('quench', 5.05)
  expect(starts.flat().map((v) => +v.toFixed(3))).toEqual([5.85, 0, 5, 0.1])
  vi.unstubAllGlobals()
})

test('a set of sounds can be off on its own, and stays off', async () => {
  const { setIsOn, switchSet } = await load()
  expect(setIsOn('openings')).toBe(true)
  switchSet('openings', false)
  vi.resetModules()
  const again = await load()
  expect([again.setIsOn('openings'), again.setIsOn('small'), again.soundIsOn()]).toEqual([false, true, true])
  again.switchSet('openings', true)
  expect(again.setIsOn('openings')).toBe(true)
})

test('every sound belongs to the set a visitor would look for it in', async () => {
  const { setOf } = await import('../../src/sound/sets')
  const names = ['enten', 'hammer-2', 'tap', 'slash-1', 'enten-kuro', 'enten-kuro-linger', 'bloom', 'card-riposte', 'defeat', 'level-up', 'thud', 'clear', 'gift-heal', 'enten-shoal']
  expect(names.map(setOf)).toEqual(['openings', 'forge', 'small', 'fight', 'techniques', 'lingering', 'techniques', 'cards', 'cards', 'cards', 'fight', 'cards', 'fight', 'techniques'])
})

test('lingering sounds last as long as their effect', async () => {
  const { lingeringIn } = await import('../../src/features/game/sounds')
  const { createWorld, startRun, step } = await import('../../src/features/game/sim/world')
  const { PRIMARY } = await import('../../src/features/game/sim/types')
  const world = createWorld(startRun('koyoi', 7))
  expect(lingeringIn(world)).toEqual({})
  world.player.imbue = 60
  expect(lingeringIn(world)).toEqual({ 'koyoi-yuri-linger': 1 })
  world.player.imbue = 10
  expect(lingeringIn(world)['koyoi-yuri-linger']).toBeLessThan(0.5)
  for (let i = 0; i < 40 && world.player.imbue > 0; i++) step(world, 0)
  expect(lingeringIn(world)).toEqual({})
  // Yuri's bed of lilies is heard for as long as it lies there
  step(world, PRIMARY)
  for (let i = 0; i < 20; i++) step(world, 0)
  expect(lingeringIn(world)).toEqual({ 'koyoi-yuri-linger': 1 })
  for (let i = 0; i < 260; i++) step(world, 0)
  expect(lingeringIn(world)).toEqual({})
  world.player.imbue = 60
  world.phase = 'over'
  expect(lingeringIn(world)).toEqual({})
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

test('an opening nobody could hear yet is joined where it has got to', async () => {
  const starts: number[][] = []
  const param = { value: 1, setValueAtTime: () => {}, linearRampToValueAtTime: () => {}, setTargetAtTime: () => {} }
  const node = () => ({ connect: (to: unknown) => to, disconnect: () => {}, gain: param, threshold: param, ratio: param, attack: param })
  class Context extends EventTarget {
    state = 'suspended'
    currentTime = 0
    sampleRate = 10
    destination = {}
    createGain = node
    createDynamicsCompressor = node
    createBuffer = () => ({ getChannelData: () => [] })
    createBufferSource = () => ({ ...node(), start: (at: number, from: number) => starts.push([at, from]), stop: () => {} })
    decodeAudioData = async () => ({ duration: 3 })
    suspend = async () => {}
    resume = async () => {
      if (this.state === 'running') return
      this.state = 'running'
      this.dispatchEvent(new Event('statechange'))
    }
  }
  vi.stubGlobal('AudioContext', Context)
  vi.stubGlobal('fetch', vi.fn(async () => new Response(new ArrayBuffer(8))))
  const now = vi.spyOn(performance, 'now').mockReturnValue(1000)
  const { playOpening, soundState } = await load()
  const skipped = playOpening('kuregumo')
  skipped()
  playOpening('enten')
  now.mockReturnValue(2000)
  expect(soundState()).toBe('waiting')
  window.dispatchEvent(new Event('pointerdown'))
  expect(soundState()).toBe('on')
  await vi.waitFor(() => expect(starts).toHaveLength(1))
  // Enten's cut is seen after 0.48 s and heard 0.38 s into its file, so a second in there is 0.9 s of the file behind it
  expect(starts[0]![0]).toBe(0)
  expect(starts[0]![1]).toBeCloseTo(0.89, 2)
  now.mockRestore()
  vi.unstubAllGlobals()
})
