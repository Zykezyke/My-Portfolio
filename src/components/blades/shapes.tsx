import type { SVGProps } from 'react'

/* Shapes shared by the guards, grips and motifs. Original artwork: nothing here
   is traced from, or a reproduction of, the series' official weapon designs. */

/** Goldfish seen from the side, about 130 units long, facing right. */
export function Goldfish({
  body = 'var(--accent)',
  fins = 'var(--accent)',
  detail = 'var(--ground)',
  ...group
}: { body?: string; fins?: string; detail?: string } & SVGProps<SVGGElement>) {
  return (
    <g {...group}>
      <g fill={fins}>
        <path opacity=".62" d="M-24 2 C-44 4 -58 22 -92 20 C-80 28 -82 38 -96 48 C-66 50 -38 32 -20 8z" />
        <path opacity=".8" d="M-24 -2 C-40 -8 -52 -34 -88 -42 C-80 -30 -86 -22 -98 -16 C-88 -10 -88 -2 -98 6 C-66 12 -40 8 -22 4z" />
        <path opacity=".8" d="M24 -17 C16 -36 -6 -44 -26 -38 C-18 -32 -20 -24 -16 -10z" />
        <path opacity=".62" d="M6 14 C2 26 -8 36 -24 38 C-20 30 -22 22 -14 10z" />
      </g>
      <path fill={body} d="M50 1 C42 -15 20 -23 -4 -17 C-17 -13 -25 -6 -30 0 C-24 7 -13 15 3 18 C24 20 42 13 50 1z" />
      <path fill={fins} opacity=".9" d="M14 7 C8 18 0 28 -14 30 C-10 22 -8 14 2 5z" />
      <g fill="none" stroke={detail} strokeWidth="1.6" strokeLinecap="round" opacity=".55">
        <path d="M26 -13 C20 -5 20 6 25 13" />
        <path d="M12 -11 q-5 5 0 10 M2 -12 q-5 5 0 10 M-8 -10 q-5 5 0 10 M7 -1 q-5 5 0 9 M-4 0 q-5 4 0 9" />
        <path d="M-34 -4 C-52 -10 -64 -26 -80 -34 M-36 0 C-56 0 -70 -4 -86 -4 M-34 8 C-52 16 -64 30 -82 38 M10 -20 C4 -28 -6 -34 -16 -34" />
      </g>
      <circle cx="36" cy="-4" r="3.4" fill={detail} />
    </g>
  )
}

/** One feather with its quill at the origin, pointing up, 100 units long. */
export function Plume({ fill, shaft = 'var(--ground)', ...group }: { fill: string; shaft?: string } & SVGProps<SVGGElement>) {
  return (
    <g {...group}>
      <path
        fill={fill}
        d="M0 -8 C-13 -20 -18 -44 -15 -62 L-10 -60 L-14 -70 C-12 -84 -6 -94 2 -101 C11 -90 16 -74 15 -58 L9 -54 L14 -49 C12 -32 8 -18 0 -8z"
      />
      <path d="M0 2 C-1 -30 0 -66 2 -94 M0 -28 L-10 -40 M0 -28 L9 -38 M0 -46 L-11 -56 M0 -64 L-9 -76 M0 -66 L10 -78" fill="none" stroke={shaft} strokeWidth="1.6" opacity=".6" />
    </g>
  )
}

/** Lily petal with its base at the origin, pointing up, 100 units long. */
export const petalPath = 'M0 0 C-20 -22 -27 -56 -15 -78 C-11 -87 -5 -94 0 -101 C5 -94 11 -87 15 -78 C27 -56 20 -22 0 0z'

/** Rolled cloud, 80 units wide, sitting on the origin's baseline: its body, then its outline. */
export const cloudBody = 'M-46 0 H18 C40 0 44 -30 22 -32 C14 -33 6 -30 4 -27 C2 -46 -28 -48 -30 -26 C-46 -28 -52 -10 -40 -8z'
export const cloudCurl =
  'M-46 0 H18 C40 0 44 -30 22 -32 C6 -33 2 -14 16 -12 C23 -11 26 -19 20 -21 M4 -27 C2 -46 -28 -48 -30 -26 C-46 -28 -52 -10 -40 -8'
