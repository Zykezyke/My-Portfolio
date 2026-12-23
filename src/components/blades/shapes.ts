export const turns = (count: number, offset = 0) => Array.from({ length: count }, (_, i) => offset + (i * 360) / count)

export const steps = (from: number, to: number, gap: number) =>
  Array.from({ length: Math.floor((to - from) / gap) + 1 }, (_, i) => from + i * gap)
