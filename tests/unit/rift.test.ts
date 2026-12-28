import { expect, it } from 'vitest'
import { riftLine, riftThrough } from '../../src/features/game/view/rift'

it('lays the cut through whoever it is meant for, wherever they stand', () => {
  const view = { x: 300, y: -420, width: 1100, height: 560 }
  for (const at of [{ x: 330, y: -46 }, { x: 850, y: -46 }, { x: 1380, y: -46 }, { x: 700, y: -330 }]) {
    const [fromX, fromY, toX, toY] = riftLine(view, riftThrough(view, at))
    expect(fromY + ((toY - fromY) * (at.x - fromX)) / (toX - fromX)).toBeCloseTo(at.y)
  }
})
