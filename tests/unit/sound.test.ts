import { beforeEach, expect, test, vi } from 'vitest'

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
