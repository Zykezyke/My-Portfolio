import { expect, test } from 'vitest'
import { fitted, isAnimated, LONGEST } from '../../src/features/blog-admin/shrink'

test('large pictures are fitted, keeping their shape, and small ones never grow', () => {
  expect(fitted(4000, 3000)).toEqual({ width: LONGEST, height: 1440 })
  expect(fitted(1000, 5000)).toEqual({ width: 384, height: LONGEST })
  expect(fitted(800, 600)).toEqual({ width: 800, height: 600 })
  expect(fitted(9000, 1)).toEqual({ width: LONGEST, height: 1 })
})

test('pictures that move are recognized, so they are left alone', () => {
  const bytes = (text: string) => Uint8Array.from(text, (letter) => letter.charCodeAt(0))
  expect(isAnimated(bytes('RIFF\x10\0\0\0WEBPVP8X\n\0\0\0\x02\0\0\0\0\0\0\0\0\0ANIM'))).toBe(true)
  expect(isAnimated(bytes('\x89PNG\r\n\x1a\n\0\0\0\rIHDR1234567890123\0\0\0\0\0\0\0\x08acTL'))).toBe(true)
  expect(isAnimated(bytes('\0\0\0\x1cftypavis'))).toBe(true)
  expect(isAnimated(bytes('\0\0\0\x1cftypavif'))).toBe(false)
  expect(isAnimated(bytes('\x89PNG\r\n\x1a\n\0\0\0\rIHDR'))).toBe(false)
  expect(isAnimated(bytes('\xff\xd8\xff\xe0 ANIM'))).toBe(false)
})
