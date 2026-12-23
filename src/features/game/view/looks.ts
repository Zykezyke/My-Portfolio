import type { Blade } from '../../../content/sections'
import { INK, PAPER } from '../../../powers/kit'
import type { BossId, FoeId } from '../rules/foes'
import type { Look } from './figure'
import type { Manner } from './poses'

/** Each blade's colors in the game: its accent on the site, a second color, and the sword's own metals. */
export const palettes: Record<Blade, { accent: string; second: string; steel: string; metal: string }> = {
  enten: { accent: '#eb6f66', second: '#d9b45f', steel: '#dfe1e4', metal: '#d3aa52' },
  kuregumo: { accent: '#8fc3ee', second: '#bfe5ea', steel: '#f0f2f4', metal: '#ced4db' },
  tobimune: { accent: '#f27f4b', second: '#ecc44a', steel: '#55555f', metal: '#a5a1ab' },
  magatsumi: { accent: '#b096e6', second: '#e6cc66', steel: '#dfe1e4', metal: '#d3aa52' },
  koyoi: { accent: '#f0a3c2', second: '#dcbb68', steel: '#dfe1e4', metal: '#d3aa52' },
  kumeyuri: { accent: '#ea9f45', second: '#ee7f74', steel: '#dfe1e4', metal: '#a8854a' },
}

export const playerLook = (blade: Blade): Look => {
  const { accent, steel, metal } = palettes[blade]
  return { robe: '#24242c', under: '#3a3a45', trim: accent, scarf: accent, skin: '#e8c9ab', headgear: 'tied', weapon: 'katana', steel, metal, bulk: 1 }
}

const base: Look = { robe: '#7d776d', under: '#4a4742', trim: '#b9b0a0', skin: '#cfae90', headgear: 'straw', weapon: 'short', steel: '#c9ccd2', metal: '#8f7a4c', bulk: 1 }

/** Enemies stay in bone, earth and iron, so the blade's color always belongs to the player. */
export const foeLooks: Record<FoeId | BossId, { look: Look; manner: Manner }> = {
  blade: { look: base, manner: 'chop' },
  bow: { look: { ...base, robe: '#5d6660', under: '#3c423f', headgear: 'hood', weapon: 'bow' }, manner: 'aim' },
  spear: { look: { ...base, robe: '#8a8f98', under: '#50545c', trim: '#d8d3c6', headgear: 'helm', weapon: 'spear' }, manner: 'thrust' },
  brute: { look: { ...base, robe: '#8b6f5a', under: '#4d3d33', headgear: 'horns', weapon: 'mallet', metal: '#c2b79c', bulk: 1.5 }, manner: 'chop' },
  lantern: { look: { ...base, robe: '#d8d0bf', under: '#6b6357', trim: '#3a352f', headgear: 'monk', weapon: 'staff', bulk: 1.1 }, manner: 'raise' },
  reed: { look: { ...base, robe: '#a7b08e', under: '#565d48', trim: PAPER, headgear: 'long', weapon: 'twin', skin: '#e0c7ae' }, manner: 'chop' },
  bell: { look: { ...base, robe: '#6b6472', under: '#3e3944', trim: '#c9a95e', headgear: 'helm', weapon: 'bell', bulk: 1.55 }, manner: 'raise' },
  kite: { look: { ...base, robe: '#e4ddcc', under: '#7b8a94', trim: '#a9c0cc', headgear: 'tied', weapon: 'fan' }, manner: 'raise' },
  abbot: { look: { ...base, robe: '#506a72', under: '#2c3b41', trim: '#c7d6d6', headgear: 'monk', weapon: 'staff', bulk: 1.35 }, manner: 'raise' },
  mask: { look: { ...base, robe: '#ddd5c6', under: '#49434b', trim: '#8d2f36', headgear: 'mask', weapon: 'twin', bulk: 1.05 }, manner: 'chop' },
  gate: { look: { ...base, robe: '#5e5148', under: '#3a312c', trim: '#c2b79c', headgear: 'horns', weapon: 'gate', bulk: 1.8 }, manner: 'chop' },
  shadow: { look: { ...base, robe: INK, under: '#1a1720', trim: '#d9d3c4', headgear: 'long', weapon: 'katana', skin: '#d9cfc6', metal: '#d3aa52', bulk: 1.1 }, manner: 'chop' },
}
