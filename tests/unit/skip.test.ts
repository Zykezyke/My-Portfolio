import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { watchSkips } from '../../src/powers/skip'

const skip = vi.fn()
let skips: ReturnType<typeof watchSkips>

beforeEach(() => {
  skip.mockClear()
  document.body.innerHTML = '<p>Text</p><button><span>Go</span></button><input /><div class="hilt"><i></i></div><section><a href="#x">Hidden</a></section>'
  skips = watchSkips({ skip, hides: (el) => el.closest('section') !== null })
  skips.ready(true)
})
afterEach(() => skips.stop())

/** jsdom has no pointer events of its own. */
const send = (el: Element, kind: string, when: number, x: number, more = {}) => {
  const event = new MouseEvent(kind, { bubbles: true, cancelable: true, clientX: x, clientY: 50, detail: 1, ...more })
  Object.defineProperties(event, { isPrimary: { value: true }, timeStamp: { value: when } })
  el.dispatchEvent(event)
  return event
}
const press = (on: string, when: number, x = 50, to = x) => {
  const el = document.querySelector(on)!
  send(el, 'pointerdown', when, x)
  send(el, 'pointerup', when + 60, to)
  return send(el, 'click', when + 61, to)
}

test('two quick clicks on empty space skip, once', () => {
  press('p', 0)
  expect(skip).not.toHaveBeenCalled()
  press('p', 200)
  expect(skip).toHaveBeenCalledExactlyOnceWith({ x: 50, y: 50 })
  press('p', 350)
  expect(skip).toHaveBeenCalledTimes(1)
})

test('slow, distant or dragged clicks do not', () => {
  press('p', 0)
  press('p', 900)
  press('p', 1100, 300)
  press('p', 1300, 300, 340)
  press('p', 1500, 340)
  expect(skip).not.toHaveBeenCalled()
})

test.each(['button', 'span', 'input', '.hilt i'])('clicks on %s do not, even as one of the two', (used) => {
  press(used, 0)
  press(used, 150)
  press('p', 300)
  press(used, 450)
  expect(skip).not.toHaveBeenCalled()
})

test('a link behind an opening cannot be clicked by accident, but keyboards still reach it', () => {
  expect(press('a', 0).defaultPrevented).toBe(true)
  // The skip reveals the link before this click arrives
  skip.mockImplementationOnce(() => skips.ready(false))
  expect(press('a', 200).defaultPrevented).toBe(true)
  expect(skip).toHaveBeenCalledTimes(1)
  expect(press('a', 2000).defaultPrevented).toBe(false)
  skips.ready(true)
  expect(send(document.querySelector('a')!, 'click', 3000, 0, { detail: 0 }).defaultPrevented).toBe(false)
})

test('nothing is listened for unless there is something to skip', () => {
  skips.ready(false)
  expect(document.documentElement).not.toHaveAttribute('data-skippable')
  press('p', 0)
  press('p', 100)
  expect(press('a', 200).defaultPrevented).toBe(false)
  skips.ready(true)
  skips.stop()
  press('p', 300)
  press('p', 400)
  expect(skip).not.toHaveBeenCalled()
  expect(document.documentElement).not.toHaveAttribute('data-skippable')
})
