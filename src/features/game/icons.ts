import type { Blade } from '../../content/sections'
import type { ExtraId, StatId, TechniqueCardId } from './rules/cards'
import type { Difficulty } from './rules/difficulty'
import type { Slot } from './rules/realms'

/* The drawings of the game's icons, on a grid of 24. All are this game's own, and all are drawn the same
   way: solid shapes in one color, a few lines around them, and details cut out. Signs.tsx shows them. */

export interface Drawing {
  solid?: string
  line?: string
  /** Lines inside the solid shapes, in the color behind them. */
  cut?: string
}

const short = (n: number) => Math.round(n * 100) / 100
const oval = (x: number, y: number, rx: number, ry = rx) => `M${short(x - rx)} ${y}a${rx} ${ry} 0 1 0 ${short(rx * 2)} 0a${rx} ${ry} 0 1 0 ${short(-rx * 2)} 0z`
const around = (n: number, turn: number, at: (angle: number, i: number) => string) => Array.from({ length: n }, (_, i) => at((i / n) * Math.PI * 2 + turn, i)).join('')
const spot = (x: number, y: number, r: number, angle: number) => `${short(x + Math.sin(angle) * r)} ${short(y - Math.cos(angle) * r)}`
const rays = (n: number, x: number, y: number, from: number, to: number, turn = 0) => around(n, turn, (a) => `M${spot(x, y, from, a)}L${spot(x, y, to, a)}`)
const star = (n: number, x: number, y: number, from: number, to: number) => `${around(n * 2, 0, (a, i) => `${i ? 'L' : 'M'}${spot(x, y, i % 2 ? from : to, a)}`)}z`
const petals = (n: number, x: number, y: number, r: number, wide: number, turn = 0) =>
  around(n, turn, (a) => `M${x} ${y}Q${spot(x, y, r * 0.65, a - wide)} ${spot(x, y, r, a)}Q${spot(x, y, r * 0.65, a + wide)} ${x} ${y}z`)

const heart = 'M12 20.5C5.5 16 3 12.5 3 9a4.6 4.6 0 0 1 9-1.5A4.6 4.6 0 0 1 21 9c0 3.5-2.5 7-9 11.5z'
const flame = 'M12.5 2.5c.5 4.5 6 6 6 11.5a6.5 6.5 0 0 1-13 0c0-3 2-4.5 2.5-7.5 1.7.8 2.7 2 3 4 1.3-2.3 1.8-5 1.5-8z'
const shield = 'M12 3l7.5 2.8v5.4c0 4.8-3 7.9-7.5 9.8-4.5-1.9-7.5-5-7.5-9.8V5.8z'
const cloud = 'M7 12.5a4 4 0 0 1 .5-8 5 5 0 0 1 9.3 1 3.6 3.6 0 0 1 .2 7z'
const turning = 'M4 10.5a8.3 8.3 0 0 1 14.5-4L20.5 8.5M20.5 4v4.5H16M20 13.5a8.3 8.3 0 0 1-14.5 4L3.5 15.5M3.5 20v-4.5H8'
/** A katana from the lower left to the upper right: a long curved blade, a round guard and a wrapped hilt. */
const blade = {
  solid: 'M8.1 14.9Q16.2 10.2 22 2 17.6 11 9.2 16zM6.1 14.1a2.7.8 45 1 1 3.8 3.8a2.7.8 45 1 1-3.8-3.8zM6.4 16.1l1.5 1.5-4.5 4.5L1.9 20.6z',
  cut: 'M4.9 17.3l1.7 1.7M3.2 19l1.7 1.7',
}
/** One lying down, as on a rack. */
const lying = (y: number) => `M9 ${y - 0.7}Q17 ${y - 0.7} 22.5 ${y - 4} 17.5 ${y + 0.6} 9 ${y + 0.7}zM7 ${y - 2.3}h.7v4.6H7zM1.5 ${y - 0.9}h4.3v1.8H1.5z`

const moves = {
  slash: blade,
  parry: { solid: 'M8.5 3l6.5 2.4v5.1c0 4.3-2.5 7.1-6.5 9-4-1.9-6.5-4.7-6.5-9V5.4z', cut: 'M8.5 7v8.5', line: 'M22 18 18 12.2l4-5.9M18.9 6H22.3v3.4' },
  dash: { solid: 'M9 5l8 7-8 7 3-7z', line: 'M2.5 8.5H6M2.5 12h5M2.5 15.5H6M17 5.5l5 6.5-5 6.5' },
  jump: { solid: 'M12 3l7.5 8.5h-4.5V16H9v-4.5H4.5z', line: 'M7 20.5h10' },
  left: { solid: 'M11.5 5v14L4 12z', line: 'M11.5 12H20' },
  right: { solid: 'M12.5 5v14L20 12z', line: 'M12.5 12H4' },
  up: { solid: 'M5 11.5h14L12 4z', line: 'M12 11.5V20' },
  down: { solid: 'M5 12.5h14L12 20z', line: 'M12 12.5V4' },
} as const satisfies Record<string, Drawing>

/** What cards gain when stacked. */
const extras = {
  reach: { solid: 'M3 20.5C11 18 18 12 21 3.5 21.5 14 13.5 20.5 3 20.5z', line: 'M3 14.5c5-1.5 9-4.5 12-10' },
  sharp: blade,
  swift: { line: 'M3 8.5h11a2.7 2.7 0 1 0-2.7-2.7M2.5 12.5h16a2.7 2.7 0 1 1-2.7 2.7M4 16.5h7' },
  tough: { solid: shield, cut: 'M12 7.5V16' },
  quick: { solid: oval(12, 13, 8), line: 'M9.5 2.5h5M12 2.5V5', cut: 'M12 8.5V13l3 2' },
  gauge: { solid: 'M12 2.5l2.3 7.2 7.2 2.3-7.2 2.3L12 21.5l-2.3-7.2L2.5 12l7.2-2.3z' },
  leech: { solid: heart, cut: 'M7 9.5a1.7 1.7 0 0 1 1.7-1.7' },
  ember: { solid: flame },
  chill: { line: `${rays(6, 12, 12, 0, 9.5)}M9.5 4 12 6.3 14.5 4M9.5 20l2.5-2.3 2.5 2.3M4 10l3-.8-.7-3M20 10l-3-.8.7-3M4 14l3 .8-.7 3M20 14l-3 .8.7 3` },
  crit: { solid: 'M12 8l4 4-4 4-4-4z', line: 'M12 2v3.5M12 18.5V22M2 12h3.5M18.5 12H22' },
  linger: { line: 'M12 12c-2-3.5-4-4.5-6-4.5a4.5 4.5 0 0 0 0 9c2 0 4-1 6-4.5s4-4.5 6-4.5a4.5 4.5 0 0 1 0 9c-2 0-4-1-6-4.5z' },
  shock: { solid: 'M9.5 2.5h5V9H18l-6 6-6-6h3.5z', line: 'M6 15.5c-2.3.5-3.5 1.3-3.5 2.3 0 2 4 3.7 9.5 3.7s9.5-1.7 9.5-3.7c0-1-1.2-1.8-3.5-2.3' },
  wise: { solid: 'M2 12c5-8 15-8 20 0-5 8-15 8-20 0z', cut: oval(12, 12, 3) },
} satisfies Record<ExtraId, Drawing>

const stats = {
  vigor: extras.leech,
  edge: blade,
  stride: extras.swift,
  mend: { solid: 'M12 3c3.5 3.5 3.5 6 0 9.5C8.5 9 8.5 6.5 12 3zM12 14c1.5-4 5-5.5 9-4.5-1 4-4.5 6-9 4.5zM12 14c-1.5-4-5-5.5-9-4.5 1 4 4.5 6 9 4.5z', line: 'M12 12.5v9' },
  guard: extras.tough,
  focus: extras.quick,
} satisfies Record<StatId, Drawing>

/** One for every ability card. */
const abilities = {
  'long-cut': extras.reach,
  'third-wave': { solid: 'M15 3c7 4.5 7 13.5 0 18 3-6 3-12 0-18z', line: 'M4 7.5c2 3 2 6 0 9M9 5c3.5 4.5 3.5 9.5 0 14' },
  echo: { solid: oval(5.5, 12, 2.5), line: 'M10.5 8c2 2.5 2 5.5 0 8M14.5 5.5c3.5 4 3.5 9 0 13M18.5 3c5 5.5 5 12.5 0 18' },
  'quick-sheath': { solid: 'M2 20C7 17.7 11 14.5 13.8 11l1.7 1.7C12 16.5 8.5 19.7 3 22zM15.2 6.7a3 1.1 45 1 1 4.2 4.2a3 1.1 45 1 1-4.2-4.2zM18.4 6.6 21 3.7l1.6 1.6-2.8 2.7z', line: 'M15.3 11.2l1.2-1.3M3 6.5h7M3 10.5h4M16 19h5' },
  'falling-star': { solid: star(5, 15, 15, 2.9, 6.5), line: 'M2.5 2.5 9 9M9.5 2.5l4 4.5M2.5 9.5 7 13.5' },
  'ghost-step': { solid: 'M8.5 20.5V10a6 6 0 0 1 12 0v10.5l-2-1.7-2 1.7-2-1.7-2 1.7-2-1.7z', cut: 'M12.7 10v1M16.5 10v1', line: 'M2.5 9H5M2.5 13H5M2.5 17H5' },
  'second-step': { solid: oval(7.5, 7.5, 2.8, 4.5) + oval(7.5, 15.5, 2, 1.7) + oval(16.5, 11, 2.8, 4.5) + oval(16.5, 19, 2, 1.7) },
  'sky-step': { solid: 'M7 21a3 3 0 0 1 .2-6 5 5 0 0 1 9.5-.3A3.2 3.2 0 0 1 17 21z', line: 'M8 6.5l4-4 4 4M8 10.5l4-4 4 4' },
  'thorn-guard': { solid: 'M12 6l5.5 2v4c0 3.5-2.2 5.7-5.5 7-3.3-1.3-5.5-3.5-5.5-7V8z', line: 'M12 3.5v-2M12 22.5v-1.5M5 5.5 3.5 4M19 5.5 20.5 4M3.5 12h-2M20.5 12h2M6 18l-1.5 1.5M18 18l1.5 1.5' },
  'ember-edge': { solid: `${blade.solid}M17.5 11.5c.2 2.3 3 3.5 3 6.5a3.5 3.5 0 0 1-7 0c0-1.5 1-2.4 1.2-3.7.8.4 1.2 1 1.5 1.7.8-1.2 1.4-2.7 1.3-4.5z`, cut: blade.cut },
  'frost-edge': { ...blade, line: rays(6, 17.5, 17, 0, 4.5) },
  'steam-burst': { solid: 'M7 21a3.7 3.7 0 0 1 0-7.3 5.7 5.7 0 0 1 10.5-.5A4 4 0 0 1 17.5 21z', line: 'M7 9.5c-2-2 2-4 0-6.5M12 7.5c-1.7-2 1.7-3.5 0-6M17 9.5c-2-2 2-4 0-6.5' },
  'fifth-spark': { solid: 'M14 2.5 6 13.5h5L9.5 21.5l9-11.5h-5.5z', line: 'M2.5 5h2.5M2.5 9H4M20 15h1.5M19 19h2.5' },
  overflow: { solid: 'M5.5 10h13l-1.3 9.5a1.7 1.7 0 0 1-1.7 1.5h-7a1.7 1.7 0 0 1-1.7-1.5z', line: 'M5.5 10c0-3 3-4 5-2.5s3.5 1 4-.5 3-1 4 3M3 10.5c-1 2-1 4-.5 6M21 10.5c1 2 1 4 .5 6M12 4V2.5' },
  'last-stand': { solid: 'M8 3.5c4 2 7-1 12 .5l-2.5 4L20 12c-5-1.5-8 1.5-12-.5z', line: 'M8 2v18.5M3 20.5c5-2 13-2 18 0' },
  'red-thread': { solid: 'M21.5 2.5 10.5 16 8 13.5z', line: 'M18.5 5C11 1 4 4 4 9.5S14 13 15.5 17s-4 5.5-11.5 3.5' },
  'opening-cut': { solid: 'M2.5 20.5C9 18.5 13.5 13.5 14.5 6 17 15 11.5 21.5 2.5 20.5z', line: 'M19.5 2.5v8M19.5 14.5v.5M3.5 13c3-1.5 5-4 6-7' },
  'mirror-edge': { solid: 'M9.5 2.5v19C5 17.5 3 14.5 3 11.5s2-6 6.5-9z', line: 'M14.5 2.5v19C19 17.5 21 14.5 21 11.5s-2-6-6.5-9zM12 4v2M12 9v2M12 14v2M12 19v2' },
  'open-palm': { solid: 'M7 13V6a1.5 1.5 0 0 1 3 0v4.5V4a1.5 1.5 0 0 1 3 0v6.5V5a1.5 1.5 0 0 1 3 0v6V8a1.5 1.5 0 0 1 3 0v7c0 4-2.5 6.5-6 6.5-3 0-4.5-1.3-6-3.5l-3.3-4.7C2.8 11.8 4.7 10.5 5.9 11.7z', cut: 'M10 7v4.5M13 6.5v5M16 7.5v4.5' },
  'second-wind': { solid: 'M14.5 13.5C10 10.5 8.5 8.5 8.5 6.2a3.1 3.1 0 0 1 6-1 3.1 3.1 0 0 1 6 1c0 2.3-1.5 4.3-6 7.3z', line: 'M2.5 9h3M2.5 13h5.5M2.5 17h13.5a2.3 2.3 0 1 1-2.3 2.3' },
  riposte: { solid: 'M14.5 9l7 5.5-7 5.5 1.5-5.5z', line: 'M4 3.5v5.5a5.5 5.5 0 0 0 5.5 5.5H16M8 3l5 5M13 3 8 8' },
  'iron-stance': { solid: 'M2.5 7H7V5h14.5c-.5 3.5-3 5-6 5.5V14l3 2.5V19h-12v-2.5l3-2.5v-3.5C6 10.5 3 9.5 2.5 7z' },
  'turning-tide': { solid: 'M2.5 19.5C4 10 8.5 4.5 14 4.5c4 0 6.5 2.5 6.5 5.5a3.5 3.5 0 0 1-7 .3C11.5 13 13 17.5 21.5 19.5z', line: 'M2.5 6c1-1.5 2.5-2.5 4-3' },
  'still-water': { solid: 'M12 2.5c2.7 3.3 3.8 5 3.8 7a3.8 3.8 0 0 1-7.6 0c0-2 1.1-3.7 3.8-7z', line: oval(12, 18, 9.5, 3.5) + oval(12, 18, 4.5, 1.3) },
  'long-shadow': { solid: `${oval(17, 4.7, 2.3)}M13.5 9.5h7l-1 11.5h-5z`, line: 'M10.5 3.5a2 2 0 0 0 0 2.7M9 9.5l1 11.5M5.5 5v1M4 10.5 4.7 20' },
  crescendo: { solid: 'M2.5 16.5h3.5V21H2.5zM7.7 12.5h3.5V21H7.7zM12.9 8h3.5v13h-3.5zM18 3h3.5v18H18z' },
  'final-cut': { solid: 'M5 16.5A8.5 8.5 0 0 1 16.5 5z', line: 'M19.5 8A8.5 8.5 0 0 1 8 19.5zM2.5 21.5l1.5-1.5M20 4l1.5-1.5' },
  kindling: { solid: 'M12.3 1.5c.4 3.7 5.2 5.3 5.2 9.7a5.5 5.5 0 0 1-11 0c0-2.5 1.6-3.8 2.1-6.2 1.4.7 2.3 1.7 2.5 3.3 1-2 1.4-4.2 1.2-6.8z', line: 'M3.5 18l17 3.5M20.5 18l-17 3.5' },
  shatter: { solid: 'M12 2.5l8 4.7v9.6l-8 4.7-8-4.7V7.2z', cut: 'M12 2.5 10.5 9l3 3L11 16l1 5.5M10.5 9 4 7.2M13.5 12l6.5 4.8M11 16l-4 2.5' },
  'first-breath': { solid: 'M6 16.5a6 6 0 0 1 12 0z', line: 'M2.5 16.5h19M12 3.5v3M4.5 7.5l2 2M19.5 7.5l-2 2M6.5 20.5h11' },
  'iron-will': { solid: 'M4 15.5a8 8 0 0 1 16 0V17H4z', cut: 'M8.5 13h7', line: 'M7.5 9C5 7.5 3.5 5.5 3.5 2.5M16.5 9c2.5-1.5 4-3.5 4-6.5M12 7.5V5M4 17l-1.5 4M20 17l1.5 4M9 21h6' },
  'swallow-cut': { solid: 'M2 5c5 .5 8.5 2.5 10 5.5C13.5 7.5 17 5.5 22 5c-1 4.5-4 7.5-8 8.5L18 21l-6-4.5L6 21l4-7.5C6 12.5 3 9.5 2 5z' },
  'back-cut': { solid: `${oval(8, 5, 2.4)}M4.5 9.5h7l-1 11.5h-5z`, line: 'M18 3c4 5 3.5 11-2.5 14.5M15 13v5h5' },
  'open-sleeve': { solid: 'M8.5 3.5 2 7.5V16h5v5h10v-5h5V7.5l-6.5-4L12 9z', cut: 'M12 9.5V21M7 11.5V16M17 11.5V16' },
  'heavy-hand': { solid: 'M5 11V8a1.9 1.9 0 0 1 3.5-1 1.9 1.9 0 0 1 3.5-.5 1.9 1.9 0 0 1 3.5.5A1.9 1.9 0 0 1 19 8v6c0 4.5-2.5 7-7 7s-7-2.5-7-6.5z', cut: 'M8.5 7v4M12 6.5V11M15.5 7v4M5.5 14.5h6a1.7 1.7 0 0 0 0-3.5H7', line: 'M7.5 3 7 1.5M12 2.8V1M16.5 3l.5-1.5' },
  encore: { solid: star(5, 12, 12, 1.8, 4), line: turning },
  momentum: { solid: 'M2 9l3 3-3 3zM7 6.5l5.5 5.5L7 17.5zM14.5 4l7.5 8-7.5 8z' },
  'long-breath': { solid: 'M6.5 3h11c0 5-3 6.5-4.3 9 1.3 2.5 4.3 4 4.3 9h-11c0-5 3-6.5 4.3-9C9.5 9.5 6.5 8 6.5 3z', cut: 'M12 12v3M9.5 18h5', line: 'M4.5 3h15M4.5 21h15' },
  unbroken: { line: 'M10 7.5H7a4.5 4.5 0 0 0 0 9h3M14 7.5h3a4.5 4.5 0 0 1 0 9h-3M8 12h8' },
  'fever-pitch': { solid: oval(6.5, 18, 3, 2.5) + oval(17, 15.5, 3, 2.5), line: 'M9.5 18V6L20 3.5v12M9.5 10.5 20 8' },
  'grand-finale': { solid: star(6, 12, 9.5, 1.7, 4), line: `${rays(6, 12, 9.5, 5.5, 8, Math.PI / 6)}M12 16v5.5M7.5 21.5l1.5-3M16.5 21.5l-1.5-3` },
  applause: { solid: 'M12 20.5 2 10.5a14 14 0 0 1 20 0z', cut: 'M12 20.5 7 7.3M12 20.5V6.3M12 20.5l5-13.2' },
} satisfies Record<TechniqueCardId, Drawing>

/** The three techniques of each blade. An Awakened one keeps its technique's icon. */
const techniques = {
  enten: [
    { solid: 'M21.5 10c-2-3.5-5.5-4.5-9-4-2 .3-3.6 1.5-4.5 4 .9 2.5 2.5 3.7 4.5 4 3.5.5 7-.5 9-4zM8 10C6.5 7 4.8 5.5 2 4.5c.8 2 1 3.5.5 5.5.5 2 .3 3.5-.5 5.5C4.8 14.5 6.5 13 8 10z', line: 'M4 20c5 1.5 12 1 16.5-3', cut: 'M17.5 9v.5M8.8 7.5c.8 1.6.8 3.4 0 5' },
    { solid: 'M20.5 5.5C16 2.5 9 4.5 6.5 12 9 19.5 16 21.5 20.5 18.5l-3-2 .5-2.5-4-2 4-2-.5-2.5zM6.5 12 2 6c.8 2.5.8 3.5.3 6 .5 2.5.5 3.5-.3 6zM20.5 10l2 2-2 2-2-2z', cut: 'M12.5 8v.5M8.2 9c.7 2 .7 4 0 6' },
    { solid: 'M12 2.5c4.5 2 7.5 6 7.5 11 0 3-1.5 6-3.5 8-1-1.7-2.5-2.5-4-2.5s-3 .8-4 2.5c-2-2-3.5-5-3.5-8 0-5 3-9 7.5-11z', cut: 'M12 7.5V15M8.5 10.5c-.5 2.2-.2 4.3.5 6M15.5 10.5c.5 2.2.2 4.3-.5 6' },
  ],
  kuregumo: [
    { solid: cloud, line: 'M13.5 10l-4 5.5h5L11 21.5' },
    { solid: 'M12 2.5l3.5 5.5v13h-7V8zM5 11.5l3.5 3V21h-6v-6.5zM19 11.5l2.5 3V21h-6v-6.5z', cut: 'M8.5 8.5l3.5 2.5 3.5-2.5M12 11v10M8.5 14.5V21M15.5 14.5V21' },
    { solid: 'M10.5 20.5V9C9 4.5 4.5 4 2.5 7.5c2.5-.5 4 .5 4 2.8 0 3.7-2 7-4.5 10.2zM13.5 20.5V9c1.5-4.5 6-5 8-1.5-2.5-.5-4 .5-4 2.8 0 3.7 2 7 4.5 10.2z' },
  ],
  tobimune: [
    { solid: 'M20.5 3C13 3 7.5 7 6.5 14.5l-.5 3.5 3.5-.5C17 16.5 21 10.5 20.5 3z', line: 'M3 21l3.5-3.5', cut: 'M7 17l8.5-8.5M10 14h5.5M12.5 11.5V7.5' },
    { solid: oval(7, 13, 4.7) + oval(17, 13, 4.7), line: 'M2 4.5c4-.5 7.5 1 10 4 2.5-3 6-4.5 10-4M10.7 18.5 12 21l1.3-2.5', cut: oval(7, 13, 1.8) + oval(17, 13, 1.8) },
    { solid: 'M12.3 4.5c.4 3 4.2 4.5 4.2 8.2a4.5 4.5 0 0 1-9 0c0-2 1.3-3.2 1.7-5.2 1.1.6 1.9 1.4 2.1 2.7.8-1.6 1.2-3.5 1-5.7z', line: 'M5 5.5a9.5 9.5 0 1 0 14 0M5 5.5 4.5 9M5 5.5 8 5M19 5.5l.5 3.5M19 5.5 16 5' },
  ],
  magatsumi: [
    { solid: `${oval(12, 4.5, 2)}M12 9C9 5.5 4.5 5 1.5 7c2 2.5 6.5 3.5 10.5 2zM12 9c3-3.5 7.5-4 10.5-2-2 2.5-6.5 3.5-10.5 2zM12 11.5c-3.5-.5-7 1-8.5 3.5 3.5 1 7 0 8.5-3.5zM12 11.5c3.5-.5 7 1 8.5 3.5-3.5 1-7 0-8.5-3.5z`, line: 'M12 6.5v15.5' },
    {
      solid: oval(4.5, 18.5, 2) + oval(8, 16, 2.2) + oval(11.5, 13, 2.4) + oval(14.8, 9.7, 2.5) + oval(18, 6, 2.8),
      cut: 'M5.5 16.5l1.7 2.3M8.9 13.7l1.9 2.6M12.2 10.5l2 2.7M15.4 7.2l2.2 2.9',
      line: 'M6.5 13.7 5 11.5M9.7 18l1.5 2.2M9.7 10.8 8 8.5M13.5 15l1.7 2.2M12.7 7.5 11 5.3M17 11.8l2 1.9M18.5 3l1-1.8M20.7 5.2l1.8-.8',
    },
    { solid: petals(6, 12, 8.5, 7.5, 0.42), cut: oval(12, 8.5, 1), line: 'M12 14v7M12 18c-3 0-5-1-6-3.5M12 18c3 0 5-1 6-3.5M3 21.5h18' },
  ],
  koyoi: [
    { solid: 'M12 14.5C7.5 13.5 4.5 10 3 5c3.5.5 6 2 7 4.5.2-3 .8-5 2-7 1.2 2 1.8 4 2 7 1-2.5 3.5-4 7-4.5-1.5 5-4.5 8.5-9 9.5z', line: 'M12 14.5v7M12 20c-3 0-4.5-1-5.5-3M12 18.5c2.5 0 4-.7 5-2.5' },
    { solid: oval(12, 10, 4.5), line: `${rays(12, 12, 10, 6.3, 8.5)}M12 18.5v3M6 20.5h.01M18 20.5h.01` },
    { solid: 'M12 8.5c4.5 1 7.5 4.5 9 9.5-3.5-.5-6-2-7-4.5-.2 3-.8 5.5-2 7.5-1.2-2-1.8-4.5-2-7.5C9 16 6.5 17.5 3 18c1.5-5 4.5-8.5 9-9.5z', line: 'M12 8.5V2M12 4.5C8.5 4.5 6 5.5 4.5 8M12 4.5c3.5 0 6 1 7.5 3.5' },
  ],
  kumeyuri: [
    { solid: 'M4 13h16c0 4.5-3.2 7-8 7s-8-2.5-8-7z', line: 'M8.5 22h7M8 10c-1.7-2 1.7-3.5 0-6M12 9c-1.7-2 1.7-4 0-6.5M16 10c-1.7-2 1.7-3.5 0-6' },
    { solid: `${oval(12, 10, 2.2)}M12 13l-3.5 5h7z`, line: 'M4.5 2.5h15M12 2.5v5M6 2.5 4.5 12M18 2.5 19.5 12M4.5 12.5l6 2.5M19.5 12.5l-6 2.5M10.5 18.5 9 22M13.5 18.5 15 22' },
    { solid: 'M9.5 2.5h5c0 2-.7 3-.7 4.5 0 2 3.7 3.5 3.7 7.5v5a2 2 0 0 1-2 2h-7a2 2 0 0 1-2-2v-5c0-4 3.7-5.5 3.7-7.5 0-1.5-.7-2.5-.7-4.5z', cut: 'M7 13.5h10M7 17.5h10', line: 'M2.5 5l2.5 1.5M21.5 5 19 6.5M2 10h2.5M22 10h-2.5' },
  ],
} satisfies Record<Blade, readonly [Drawing, Drawing, Drawing]>

/** What takes the place of Thornswarm's garden once it is fully grown: wings, and one line through them. */
const eclosion: Drawing = { solid: 'M11.2 12.5C10 7 6.5 3 1.8 2.8c-.4 4 .8 8 3.2 10 2 1.2 4.2.8 6.2-.3zM12.8 12.5C14 7 17.5 3 22.2 2.8c.4 4-.8 8-3.2 10-2 1.2-4.2.8-6.2-.3zM11.2 13.5c-2.6-.4-5 .6-6 2.6.5 2.4 1.7 4.2 3.4 5 1.9-1.6 2.8-4.5 2.6-7.6zM12.8 13.5c2.6-.4 5 .6 6 2.6-.5 2.4-1.7 4.2-3.4 5-1.9-1.6-2.8-4.5-2.6-7.6z', cut: 'M4 5l4 5M20 5l-4 5M1 14.5 23 8.5' }

/** What each blade always does. */
const passives = {
  enten: { solid: 'M21.5 12c-1.5-3-4.5-4-7.5-3-1.3.4-2.2 1.5-2.5 3 .3 1.5 1.2 2.6 2.5 3 3 1 6 0 7.5-3zM11.5 12 7.5 8.5v7z', line: 'M2.5 5.5h9M2.5 12H4M2.5 18.5h9' },
  kuregumo: { solid: cloud, line: 'M7.5 16 6.5 19M12 16l-1.5 5M16.5 16l-1 3' },
  tobimune: extras.swift,
  magatsumi: { solid: 'M12 2.5c4.5 5.5 7 8.5 7 12a7 7 0 0 1-14 0c0-3.5 2.5-6.5 7-12z', cut: 'M8.5 14.5A3.5 3.5 0 0 0 12 18' },
  koyoi: { solid: heart, cut: 'M12.5 7.5l-2.5 4 4 2-2 4' },
  kumeyuri: { solid: 'M3 12.5h13c0 4-2.7 6.5-6.5 6.5S3 16.5 3 12.5z', line: 'M6.5 21.5h6M18 3v7M14.5 6.5h7' },
} satisfies Record<Blade, Drawing>

const odds = {
  calm: { solid: 'M12 5c3 3 4 6 4 8.5 0 2-1.5 4-4 5-2.5-1-4-3-4-5C8 11 9 8 12 5z', line: 'M6 11c-1.3-.4-2.7-.5-4-.2 1 5 5 8 10 8s9-3 10-8c-1.3-.3-2.7-.2-4 .2' },
  steady: { solid: 'M2 19.5 9 6l4 7.5 2-3.5 7 9.5z', cut: 'M6 11l3 2 2.5-2' },
  fierce: { solid: flame },
  peerless: { solid: 'M12 11C10 6 6 3.5 2 4c0 5 2.5 8.5 8 9-3 .5-5 2.5-5 5.5 4 .5 6-2 7-5 1 3 3 5.5 7 5 0-3-2-5-5-5.5 5.5-.5 8-4 8-9-4-.5-8 2-10 7z', cut: 'M12 11v6.5', line: 'M12 9.5 10 6.5M12 9.5l2-3' },
} satisfies Record<Difficulty, Drawing>

/** The rest of the buttons, and what the leaderboard counts. */
const signs = {
  realm: { solid: 'M2 4.5c6.5 2 13.5 2 20 0l-1 3.5H3z', line: 'M5 12.5h14M7.5 8v13M16.5 8v13' },
  again: { line: turning },
  lesson: { solid: 'M2.5 5.2c3.4-1 6.3-.6 8.9 1.3v13c-2.6-1.9-5.5-2.3-8.9-1.3zM21.5 5.2c-3.4-1-6.3-.6-8.9 1.3v13c2.6-1.9 5.5-2.3 8.9-1.3z', cut: 'M5 9.3c1.5-.2 2.7 0 4 .6M5 12.8c1.5-.2 2.7 0 4 .6M19 9.3c-1.5-.2-2.7 0-4 .6M19 12.8c-1.5-.2-2.7 0-4 .6' },
  play: { solid: 'M6.5 3.5 20 12 6.5 20.5z' },
  leave: { solid: 'M3.5 3h8v18h-8z', cut: 'M8.5 11.5v1', line: 'M15 12h6.5M18 8l4 4-4 4' },
  back: { solid: 'M10.5 5v14L3 12z', line: 'M10.5 12H21' },
  none: { line: 'M6 6l12 12M18 6 6 18' },
  blades: { solid: lying(9) + lying(18.5) },
  post: { solid: 'M7 3h10v6a5 5 0 0 1-10 0z', line: 'M7 5H3c0 4 1.5 6 4.5 6M17 5h4c0 4-1.5 6-4.5 6M12 14v4M8 21h8M9.5 18h5' },
  score: { solid: star(5, 12, 12.7, 4.3, 10) },
  foe: { solid: 'M5 8 3 2l5.5 3.5h7L21 2l-2 6v6c0 4-3 7-7 7.5-4-.5-7-3.5-7-7.5z', cut: 'M8 11l3 1.5M16 11l-3 1.5M9 17h6' },
  damage: { solid: star(8, 12, 12, 5.5, 10) },
} satisfies Record<string, Drawing>

const named = <Kind extends string, Id extends string>(kind: Kind, all: Record<Id, Drawing>) =>
  Object.fromEntries(Object.entries<Drawing>(all).map(([id, drawing]) => [`${kind}-${id}`, drawing])) as Record<`${Kind}-${Id}`, Drawing>
const bySlot = Object.fromEntries(Object.entries(techniques).flatMap(([id, three]) => three.map((drawing, i) => [`${id}-${i}`, drawing]))) as Record<`${Blade}-${Slot}`, Drawing>

export const drawings = {
  ...moves,
  ...signs,
  ...extras,
  ...bySlot,
  eclosion,
  ...named('stat', stats),
  ...named('card', abilities),
  ...named('passive', passives),
  ...named('odds', odds),
}
export type SignId = keyof typeof drawings
