import { expect, it } from 'vitest'
import { pickActive } from '../../src/lib/activeSection'

it('picks the last section above the reading line', () => {
  expect(pickActive([-900, -100, 700], 300, false)).toBe(1)
})
it('falls back to the first section when none has reached the line', () => {
  expect(pickActive([400, 900], 300, false)).toBe(0)
})
it('picks the last section at the bottom of the page', () => {
  expect(pickActive([-900, -100, 700], 300, true)).toBe(2)
})
