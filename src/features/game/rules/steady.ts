/* Browsers may round Math.sin, Math.pow and the like differently in the last digit. A run has to
   play out the same everywhere, because the leaderboard replays it, so the fight uses these. */

/** `base` to a whole power. */
export const power = (base: number, exponent: number) => {
  let result = 1
  for (let square = base, left = exponent; left > 0; left = Math.floor(left / 2), square *= square) if (left % 2) result *= square
  return result
}

/** Close to a sine: swings between -1 and 1 once every 2π. */
export const wave = (x: number) => {
  const turns = x / 6.283185307179586
  const at = (turns - Math.floor(turns)) * 2
  return at < 1 ? 4 * at * (1 - at) : -4 * (at - 1) * (2 - at)
}

/** Turns a direction by a small angle, up to about a quarter turn. */
export const turned = (x: number, y: number, angle: number) => {
  const s = angle * angle
  const sin = angle * (1 - (s / 6) * (1 - (s / 20) * (1 - s / 42)))
  const cos = 1 - (s / 2) * (1 - (s / 12) * (1 - s / 30))
  return { x: x * cos - y * sin, y: x * sin + y * cos }
}
