import { haste } from '../../src/features/game/sim/foes'
import type { Foe, World } from '../../src/features/game/sim/types'

/** Whether an attack lands within this many ticks. */
export const landsSoon = (w: World, foe: Foe, ticks: number) => foe.state === 'windup' && foe.moves[foe.move]!.windup * haste(w, foe) - foe.t <= ticks
