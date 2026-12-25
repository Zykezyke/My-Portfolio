import { hurtFoe, living, touches } from './combat.ts'
import { grown, slashes } from './player.ts'
import type { Clone, Foe, World } from './types.ts'

/* The copies of the player that Last Call brings along. Each runs to an enemy and cuts, over and over, for a
   share of what the player's own slashes do. Nothing can hurt them, and they leave by themselves. */

const RUN = 9
/** How close they go, and from how far away they still reach. */
const STANDS = 56
const REACHES = 84
/** What someone already taken care of counts as further away, so they spread out. */
const TAKEN = 260

const pick = (w: World, clone: Clone): Foe | undefined => {
  const others = w.clones.filter((one) => one !== clone).map(({ foe }) => foe)
  const far = (foe: Foe) => Math.abs(foe.x - clone.x) + Math.abs(foe.y - clone.y) + TAKEN * others.filter((key) => key === foe.key).length
  return living(w).reduce<Foe | undefined>((best, foe) => (!best || far(foe) < far(best) ? foe : best), undefined)
}

const move = (w: World, clone: Clone) => {
  clone.life--
  if (clone.cuts) {
    const cut = slashes[clone.step]!
    clone.t++
    if (clone.t === cut.from + 1)
      for (const foe of living(w))
        if (touches(foe, clone.x + clone.face * 42, clone.y + 46, 57, 52)) hurtFoe(w, foe, { damage: cut.damage * grown(w) * clone.share, push: clone.face, slash: true, quiet: true })
    if (clone.t < cut.next) return
    clone.cuts = false
    clone.step = (clone.step + 1) % slashes.length
    clone.t = 0
  }
  const foe = living(w).find(({ key }) => key === clone.foe) ?? pick(w, clone)
  clone.foe = foe?.key ?? null
  // With nobody left they come back to the player
  const goal = foe ?? w.player
  const off = goal.x - clone.x
  if (Math.abs(off) > 4) clone.face = off < 0 ? -1 : 1
  const gap = Math.abs(off) - (foe ? STANDS : 90)
  if (gap > 0) clone.x += clone.face * Math.min(gap, RUN)
  clone.y += (goal.y - clone.y) * 0.2
  if (foe && Math.abs(off) <= REACHES && Math.abs(goal.y - clone.y) < 40) {
    clone.cuts = true
    clone.t = 0
  } else clone.t++
}

export const moveClones = (w: World) => {
  if (!w.clones.length) return
  w.from = null
  for (const clone of w.clones) {
    if (clone.wait > 0) clone.wait--
    else move(w, clone)
  }
  w.clones = w.clones.filter(({ life }) => life > 0)
}
