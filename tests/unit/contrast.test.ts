import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const css = readFileSync('src/styles/blades.css', 'utf8')
const token = (name: string, from = css) => {
  const hex = new RegExp(`--${name}: (#[0-9a-f]{6})`).exec(from)?.[1]
  if (!hex) throw new Error(`Missing token ${name}`)
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
}
const luminance = (rgb: number[]) => {
  const [r, g, b] = rgb.map((v) => {
    const c = v / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (a: number[], b: number[]) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number]
  return (hi + 0.05) / (lo + 0.05)
}

const neutrals = ['canvas', 'surface', 'raised'] as const
const root = /:root \{[^}]+\}/.exec(css)![0]
const blades = [...css.matchAll(/\[data-blade='(\w+)'\] \{([^}]+)\}/g)].map((m) => ({ name: m[1]!, body: m[2]! }))

describe('palette contrast', () => {
  it('defines all six blades', () => {
    expect(blades.map((b) => b.name).sort()).toEqual(
      ['enten', 'koyoi', 'kumeyuri', 'kuregumo', 'magatsumi', 'tobimune'],
    )
  })

  it.each(neutrals)('text and control borders are readable on %s', (bg) => {
    expect(contrast(token('text', root), token(bg, root))).toBeGreaterThanOrEqual(4.5)
    expect(contrast(token('text-muted', root), token(bg, root))).toBeGreaterThanOrEqual(4.5)
    expect(contrast(token('control-border', root), token(bg, root))).toBeGreaterThanOrEqual(3)
  })

  it.each(blades)('$name accents are readable on every neutral and its own tint', ({ body }) => {
    const accent = token('accent', body)
    const tint = token('surface', root).map((v, i) => v * 0.88 + accent[i]! * 0.12)
    for (const color of [accent, token('accent-2', body)]) {
      for (const bg of [...neutrals.map((n) => token(n, root)), tint]) {
        expect(contrast(color, bg)).toBeGreaterThanOrEqual(4.5)
      }
    }
    expect(contrast(token('text-muted', root), tint)).toBeGreaterThanOrEqual(4.5)
  })
})
