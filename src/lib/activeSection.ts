/**
 * Index of the section being read: the last one whose top has passed the
 * reading line. At the bottom of the page the last section always wins, since
 * a short one may never reach the line.
 */
export function pickActive(tops: readonly number[], line: number, atBottom: boolean): number {
  if (atBottom) return tops.length - 1
  return Math.max(
    0,
    tops.findLastIndex((top) => top <= line),
  )
}
