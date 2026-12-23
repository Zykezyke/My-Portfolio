import type { ReactNode } from 'react'
import type { DrawnBlade } from './Guard'
import { Goldfish, petalPath } from './shapes'

/* Grips lie flat along the x axis: pommel at 0, collar at 404, about 54 units tall. */

export const gripOutline = 'M20 -26 Q210 -21 404 -27 V27 Q210 21 20 26z'

const steps = (from: number, to: number, gap: number) =>
  Array.from({ length: Math.floor((to - from) / gap) + 1 }, (_, i) => from + i * gap)

/** Crossed cord over red ray skin, with a gold goldfish under the palm. */
function EntenGrip() {
  return (
    <>
      <path d={gripOutline} fill="color-mix(in srgb, var(--accent) 72%, var(--iron))" />
      <g fill="var(--accent-2)" opacity=".5">
        {steps(28, 400, 9).flatMap((x, i) =>
          [-14, -5, 4, 13].map((y) => <circle key={`${x},${y}`} cx={x} cy={y + (i % 2) * 4} r="1.5" />),
        )}
      </g>
      <g fill="var(--iron)" stroke="var(--iron-light)" strokeWidth="1.2">
        {steps(-20, 400, 38).map((x) => (
          <g key={x}>
            <path d={`M${x} 29 L${x + 38} -29 H${x + 54} L${x + 16} 29z`} />
            <path d={`M${x} -29 L${x + 38} 29 H${x + 54} L${x + 16} -29z`} />
            <path d={`M${x + 27} -10 L${x + 35} 0 L${x + 27} 10 L${x + 19} 0z`} />
          </g>
        ))}
      </g>
      <Goldfish transform="translate(218 0) scale(.5)" body="var(--accent-2)" fins="var(--accent-2)" detail="var(--iron)" />
    </>
  )
}

/** Tight slanted wrap, with cloud rolls along the length. */
function KuregumoGrip() {
  return (
    <>
      <path d={gripOutline} fill="var(--iron)" />
      {steps(0, 400, 21).map((x, i) => (
        <path
          key={x}
          d={`M${x} 29 C${x + 6} 10 ${x + 16} -10 ${x + 26} -29 H${x + 43} C${x + 33} -10 ${x + 23} 10 ${x + 17} 29z`}
          fill={i % 3 ? 'color-mix(in srgb, var(--accent-2) 34%, var(--iron))' : 'color-mix(in srgb, var(--accent) 62%, var(--iron))'}
          stroke="var(--iron)"
          strokeWidth="2"
        />
      ))}
      <path
        d="M112 14 H250 C278 14 278 -16 256 -16 C240 -16 240 2 254 1 M150 4 H214 C234 4 232 -18 216 -17 C205 -16 206 -4 216 -6"
        fill="none"
        stroke="var(--text)"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </>
  )
}

/** Overlapping feathers, laid from guard to pommel. */
function TobimuneGrip() {
  const tones = [
    'var(--iron-light)',
    'color-mix(in srgb, var(--accent-2) 62%, var(--iron))',
    'color-mix(in srgb, var(--accent) 78%, var(--iron))',
  ]
  return (
    <>
      <path d={gripOutline} fill="var(--iron)" />
      {steps(0, 380, 19).map((x, i) =>
        (i % 2 ? [-18, 0, 18] : [-27, -9, 9, 27]).map((y) => (
          <g key={`${x},${y}`}>
            <path
              d={`M${x + 46} ${y - 10} C${x + 28} ${y - 11} ${x + 12} ${y - 8} ${x} ${y} C${x + 12} ${y + 8} ${x + 28} ${y + 11} ${x + 46} ${y + 10}z`}
              fill={tones[Math.floor(i / 2) % 3]}
              stroke="var(--iron)"
              strokeWidth="1.6"
            />
            <path d={`M${x + 4} ${y} H${x + 30}`} stroke="var(--iron)" strokeWidth="1.2" opacity=".7" />
          </g>
        )),
      )}
    </>
  )
}

/** Jointed shell plates with short spurs, like a centipede's back. */
function MagatsumiGrip() {
  return (
    <>
      {steps(22, 376, 32).map((x, i) => (
        <g key={x} stroke="var(--ground)" strokeWidth="1.5">
          <path d={`M${x + 20} -22 C${x + 14} -36 ${x + 4} -40 ${x - 8} -40 C${x} -34 ${x + 2} -28 ${x + 6} -20z`} fill="var(--accent-2)" />
          <path d={`M${x + 20} 22 C${x + 14} 36 ${x + 4} 40 ${x - 8} 40 C${x} 34 ${x + 2} 28 ${x + 6} 20z`} fill="var(--accent-2)" />
          <path
            d={`M${x} -21 C${x + 12} -31 ${x + 30} -30 ${x + 38} -24 C${x + 44} -8 ${x + 44} 8 ${x + 38} 24 C${x + 30} 30 ${x + 12} 31 ${x} 21 C${x - 5} 8 ${x - 5} -8 ${x} -21z`}
            fill={i % 2 ? 'var(--iron)' : 'color-mix(in srgb, var(--accent) 45%, var(--iron))'}
          />
          <path d={`M${x + 6} -16 C${x + 14} -22 ${x + 24} -22 ${x + 31} -18`} fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinecap="round" />
          <path d={`M${x + 34} -12 C${x + 37} -4 ${x + 37} 4 ${x + 34} 12`} fill="none" stroke="var(--iron-light)" />
        </g>
      ))}
    </>
  )
}

/** Lacquer wound with two flowering vines. */
function KoyoiGrip() {
  const vine = (sign: number) =>
    `M20 ${sign * 16} ` + steps(20, 372, 64).map((x, i) => `C${x + 22} ${sign * (i % 2 ? -22 : 22)} ${x + 42} ${sign * (i % 2 ? 22 : -22)} ${x + 64} ${sign * (i % 2 ? 16 : -16)}`).join(' ')
  return (
    <>
      <path d={gripOutline} fill="color-mix(in srgb, var(--accent-2) 24%, var(--iron))" />
      <path d="M20 -17 Q210 -12 404 -18" fill="none" stroke="var(--accent-2)" strokeWidth="3" opacity=".35" />
      <g fill="none" strokeWidth="4.5" strokeLinecap="round">
        <path d={vine(1)} stroke="var(--iron-light)" />
        <path d={vine(-1)} stroke="var(--accent)" />
      </g>
      {steps(52, 372, 64).map((x, i) => (
        <g key={x} transform={`translate(${x} 0)`}>
          <path d="M8 0 C14 -14 28 -16 36 -12 C32 -2 20 4 8 0z M-8 0 C-14 14 -28 16 -36 12 C-32 2 -20 -4 -8 0z" fill="var(--iron-light)" />
          {i % 2 ? (
            [0, 60, 120, 180, 240, 300].map((deg) => (
              <path key={deg} d={petalPath} transform={`rotate(${deg}) scale(.19)`} fill="var(--accent-2)" stroke="var(--iron)" strokeWidth="6" />
            ))
          ) : (
            <circle r="9" fill="var(--accent)" stroke="var(--iron)" strokeWidth="1.5" strokeDasharray="2.5 2" />
          )}
          {i % 2 === 1 && <circle r="4" fill="var(--accent)" />}
        </g>
      ))}
    </>
  )
}

const cap = 'M28 -28 C8 -30 -6 -20 -6 0 C-6 20 8 30 28 28z'

export const pommels: Record<DrawnBlade, ReactNode> = {
  enten: (
    <>
      <g fill="var(--accent)">
        <path opacity=".55" d="M0 4 C-26 6 -40 30 -84 32 C-70 40 -76 50 -92 58 C-50 60 -20 38 4 14z" />
        <path opacity=".85" d="M2 -4 C-22 -8 -44 6 -88 -8 C-78 2 -84 12 -98 18 C-60 28 -26 18 4 8z" />
      </g>
      <path d={cap} fill="var(--iron)" stroke="var(--accent-2)" strokeWidth="2.5" />
      <path d="M18 -18 C4 -16 2 16 18 18" fill="none" stroke="var(--accent-2)" strokeWidth="2" />
    </>
  ),
  kuregumo: (
    <>
      <path d="M28 -28 C-8 -40 -48 -30 -46 2 C-44 30 -4 32 -4 8 C-4 -8 -26 -8 -25 5 C-24 12 -15 12 -14 6 C-10 26 10 30 28 28z" fill="var(--iron)" stroke="var(--accent-2)" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M22 -17 C-4 -26 -34 -20 -34 2" fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinecap="round" />
    </>
  ),
  tobimune: (
    <>
      <path d="M28 -28 C4 -38 -30 -28 -40 2 C-44 16 -42 28 -34 38 C-32 22 -22 14 -8 18 C4 24 14 28 28 28z" fill="var(--iron)" stroke="var(--accent)" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M-40 4 C-26 2 -14 8 -8 18 C-22 14 -32 22 -34 38 C-42 28 -44 16 -40 4z" fill="var(--accent)" />
      <circle cx="-8" cy="-9" r="5" fill="var(--accent-2)" />
      <circle cx="-9" cy="-9" r="2" fill="var(--iron)" />
    </>
  ),
  magatsumi: (
    <>
      <path d="M26 -22 C8 -28 -8 -26 -18 -16 C-40 -22 -58 -40 -58 -66 C-46 -50 -30 -46 -8 -40 C8 -36 20 -30 28 -18z" fill="var(--accent)" stroke="var(--ground)" strokeWidth="1.5" />
      <path d="M30 -25 C6 -30 -18 -18 -18 0 C-18 18 6 30 30 25z" fill="var(--iron)" stroke="var(--accent)" strokeWidth="2.5" />
      <circle cx="-4" cy="-6" r="3" fill="var(--accent-2)" />
      <circle cx="-4" cy="6" r="3" fill="var(--accent-2)" />
    </>
  ),
  koyoi: (
    <>
      {[-128, -52, -108, -72, -90].map((deg, i) => (
        <path key={deg} d={petalPath} transform={`translate(26 0) rotate(${deg}) scale(.68)`} fill={i === 4 ? 'var(--accent-2)' : i > 1 ? 'color-mix(in srgb, var(--accent-2) 72%, var(--iron))' : 'var(--iron-light)'} stroke="var(--ground)" strokeWidth="2.5" />
      ))}
      <path d="M32 -28 C16 -26 8 -14 6 0 C8 14 16 26 32 28z" fill="var(--iron)" stroke="var(--accent)" strokeWidth="2.5" />
    </>
  ),
}

export const grips: Record<DrawnBlade, () => ReactNode> = {
  enten: EntenGrip,
  kuregumo: KuregumoGrip,
  tobimune: TobimuneGrip,
  magatsumi: MagatsumiGrip,
  koyoi: KoyoiGrip,
}
