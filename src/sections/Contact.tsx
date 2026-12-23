import { CutEdge, InspiredBy } from '../components/SectionParts'
import { disclaimer, profile } from '../content/profile'

export function Contact() {
  return (
    <section id="contact" data-blade="kumeyuri" aria-labelledby="contact-title" className="bg-ground">
      <CutEdge blade="kumeyuri" after="koyoi" />
      <div className="above-powers wrap section-pad grid min-h-[52rem] items-center gap-8 lg:grid-cols-[auto_1fr]">
        {/* The opening's wobble; banquet.ts turns it down to nothing, then takes it off */}
        <svg className="absolute size-0" aria-hidden="true">
          <filter id="tipsy" x="-15%" y="-15%" width="130%" height="130%" colorInterpolationFilters="sRGB">
            <feTurbulence type="fractalNoise" baseFrequency="0.004 0.014" numOctaves="1" seed="4" result="waves" />
            <feDisplacementMap in="SourceGraphic" in2="waves" scale="0" xChannelSelector="R" yChannelSelector="G" />
            <feGaussianBlur stdDeviation="0" />
          </filter>
        </svg>
        <div className="quiet mt-24" data-tipsy="">
        <h2 id="contact-title">Contact</h2>
        <InspiredBy blade="kumeyuri" className="mt-3" />
        <p className="mt-8 max-w-[44ch] text-xl">
          You can reach me by email. I’m based in {profile.location}.
        </p>
        <a
          href={`mailto:${profile.email}`}
          className="text-link mt-8 inline-block font-display text-[clamp(2rem,8vw,4rem)] leading-tight font-extrabold"
        >
          {profile.email}
        </a>
        <p className="mt-6">
          <a className="text-link inline-block py-2 font-semibold" href={profile.github}>
            See my code on GitHub
          </a>
        </p>
        </div>
        <div data-power-anchor="stage" className="h-[34rem] max-lg:h-96" />
      </div>
    </section>
  )
}

export function Footer() {
  return (
    <footer className="above-powers wrap py-12 pb-24 text-sm text-muted">
      <p className="max-w-[90ch]">{disclaimer}</p>
    </footer>
  )
}
