import type { Blade } from '../../../content/sections'
import { PAPER } from '../../../powers/kit'
import type { BossId, FoeId, HelperId } from '../rules/foes'
import type { Look } from './figure'
import type { Manner } from './foeMoves'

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
  return { robe: '#24242c', under: '#3a3a45', trim: accent, scarf: accent, skin: '#e8c9ab', headgear: 'tied', weapon: 'katana', sword: blade, steel, metal, bulk: 1, hem: 26 }
}

const base: Look = { robe: '#7d776d', under: '#4a4742', trim: '#b9b0a0', skin: '#cfae90', headgear: 'straw', weapon: 'short', steel: '#c9ccd2', metal: '#8f7a4c', bulk: 1 }

/** Enemies stay in bone, earth and iron, so the blade's color always belongs to the player. */
type Fighter = Exclude<FoeId | BossId, Extract<HelperId, 'post' | 'gong' | 'pillar' | 'thorn'>> | 'armed' | 'drawn'
const reflection: Look = { ...base, robe: '#c9d2d6', under: '#5d6a72', trim: '#3f4a52', headgear: 'mask', weapon: 'katana', steel: '#eef2f4' }
const shadowLook: Look = { ...base, robe: '#17141f', under: '#241f30', trim: '#e4ddcd', headgear: 'long', weapon: 'none', skin: '#d9cfc6', metal: '#d3aa52', bulk: 1.05, hem: 44, lining: '#8f78c4' }
export const foeLooks: Record<Fighter, { look: Look; manner: Manner }> = {
  blade: { look: base, manner: 'chop' },
  bow: { look: { ...base, robe: '#5d6660', under: '#3c423f', headgear: 'hood', weapon: 'bow' }, manner: 'aim' },
  spear: { look: { ...base, robe: '#8a8f98', under: '#50545c', trim: '#d8d3c6', headgear: 'helm', weapon: 'spear' }, manner: 'thrust' },
  brute: { look: { ...base, robe: '#8b6f5a', under: '#4d3d33', headgear: 'horns', weapon: 'mallet', metal: '#c2b79c', bulk: 1.5 }, manner: 'heavy' },
  runner: { look: { ...base, robe: '#4f4a55', under: '#2f2c35', trim: '#a8574c', scarf: '#a8574c', headgear: 'hood', weapon: 'twin' }, manner: 'lunge' },
  shield: { look: { ...base, robe: '#767c74', under: '#454a45', trim: '#c8c2ae', headgear: 'helm', weapon: 'short', carries: 'shield', bulk: 1.2 }, manner: 'thrust' },
  seeker: { look: { ...base, robe: '#6a7a80', under: '#394349', trim: '#bfe0dc', headgear: 'long', weapon: 'none', carries: 'spirit', skin: '#d9d2c4' }, manner: 'command' },
  banner: { look: { ...base, robe: '#96795c', under: '#54412f', trim: '#b5443c', headgear: 'helm', weapon: 'flag', bulk: 1.15 }, manner: 'bear' },
  mage: { look: { ...base, robe: '#54496a', under: '#332c42', trim: '#cbbf9b', headgear: 'hood', weapon: 'rings', metal: '#d8b765' }, manner: 'raise' },
  ronin: { look: { ...base, robe: '#3f4a5c', under: '#2a303c', trim: '#dcd5c4', scarf: '#dcd5c4', headgear: 'straw', weapon: 'katana', steel: '#eef0f2' }, manner: 'lunge' },
  puller: { look: { ...base, robe: '#7a3f48', under: '#40262c', trim: '#e2c4a8', headgear: 'long', weapon: 'thread', skin: '#e0c7ae' }, manner: 'thrust' },
  mirror: { look: reflection, manner: 'chop' },
  double: { look: reflection, manner: 'chop' },
  drummer: { look: { ...base, robe: '#80664a', under: '#463728', trim: '#d9b45f', headgear: 'horns', weapon: 'sticks', carries: 'drum', metal: '#d9b45f', bulk: 1.45 }, manner: 'drum' },
  puppet: { look: { ...base, robe: '#c6bda8', under: '#7b8a94', trim: '#a9c0cc', headgear: 'mask', weapon: 'twin', bulk: 0.9 }, manner: 'lunge' },
  acolyte: { look: { ...base, robe: '#5f7a80', under: '#35464b', trim: '#c7d6d6', headgear: 'monk', weapon: 'none', carries: 'spirit' }, manner: 'command' },
  shade: { look: { ...shadowLook, weapon: 'katana', skin: '#2a2433', trim: '#8f78c4', steel: '#8f78c4' }, manner: 'lunge' },
  lantern: { look: { ...base, robe: '#d8d0bf', under: '#6b6357', trim: '#3a352f', headgear: 'monk', weapon: 'staff', bulk: 1.1 }, manner: 'raise' },
  reed: { look: { ...base, robe: '#a7b08e', under: '#565d48', trim: PAPER, headgear: 'long', weapon: 'twin', skin: '#e0c7ae' }, manner: 'dance' },
  bell: { look: { ...base, robe: '#6b6472', under: '#3e3944', trim: '#c9a95e', headgear: 'helm', weapon: 'bell', bulk: 1.55 }, manner: 'heavy' },
  kite: { look: { ...base, robe: '#e4ddcc', under: '#7b8a94', trim: '#a9c0cc', headgear: 'tied', weapon: 'fan' }, manner: 'fan' },
  abbot: { look: { ...base, robe: '#506a72', under: '#2c3b41', trim: '#c7d6d6', headgear: 'monk', weapon: 'staff', bulk: 1.35 }, manner: 'raise' },
  mask: { look: { ...base, robe: '#ddd5c6', under: '#49434b', trim: '#8d2f36', headgear: 'mask', weapon: 'twin', bulk: 1.05 }, manner: 'dance' },
  gate: { look: { ...base, robe: '#5e5148', under: '#3a312c', trim: '#c2b79c', headgear: 'horns', weapon: 'gate', bulk: 1.8 }, manner: 'heavy' },
  shadow: { look: shadowLook, manner: 'peerless' },
  // The same man with the scabbard at his hip, once his blade has left it, and once he has taken hold of that
  drawn: { look: { ...shadowLook, scabbard: 'magatsumi', cord: '#8f78c4' }, manner: 'peerless' },
  armed: { look: { ...shadowLook, weapon: 'katana', sword: 'magatsumi', ink: 3, cord: '#8f78c4', steel: '#eef0f2' }, manner: 'armed' },
}
