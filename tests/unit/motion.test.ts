import { expect, it } from 'vitest'
import { pickMotion, stepDown } from '../../src/powers/motion'

const strong = { prefersStill: false, savesData: false, threads: 12, memory: 16 }

it('gives strong systems full motion', () => {
  expect(pickMotion(strong)).toBe('full')
  // Some browsers don't report memory or threads
  expect(pickMotion({ prefersStill: false, savesData: false })).toBe('full')
})

it('reduces motion on modest systems and when saving data', () => {
  expect(pickMotion({ ...strong, threads: 4 })).toBe('reduced')
  expect(pickMotion({ ...strong, memory: 4 })).toBe('reduced')
  expect(pickMotion({ ...strong, savesData: true })).toBe('reduced')
})

it('shows still artwork on very weak systems and to visitors who ask for less motion', () => {
  expect(pickMotion({ ...strong, memory: 1 })).toBe('none')
  expect(pickMotion({ ...strong, prefersStill: true })).toBe('none')
})

it('steps down one mode at a time', () => {
  expect(stepDown('full')).toBe('reduced')
  expect(stepDown('reduced')).toBe('none')
})
