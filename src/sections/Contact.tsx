import { ExternalLink } from '../components/ExternalLink'
import { CutEdge } from '../components/SectionParts'
import { disclaimer, profile } from '../content/profile'

export function Contact() {
  return (
    <section id="contact" data-blade="magatsumi" aria-labelledby="contact-title" className="bg-ground">
      <CutEdge after="koyoi" />
      <div className="above-powers wrap section-pad grid min-h-[60rem] items-center gap-x-8 gap-y-20 pb-72 lg:grid-cols-[auto_1fr]">
        <div data-power-anchor="grid" className="quiet mt-24">
        <h2 id="contact-title">Contact</h2>
        <p className="mt-8 max-w-[44ch] text-xl">
          You can reach me by email. I’m based in {profile.location}.
        </p>
        <a
          href={`mailto:${profile.email}`}
          className="text-link mt-8 inline-block font-display text-[clamp(2rem,8vw,4rem)] leading-tight font-extrabold"
        >
          {profile.email}
        </a>
        <p className="mt-6 flex flex-wrap gap-x-8">
          <ExternalLink className="text-link inline-block py-2 font-semibold" href={profile.linkedin}>
            Find me on LinkedIn
          </ExternalLink>
          <ExternalLink className="text-link inline-block py-2 font-semibold" href={profile.github}>
            See my code on GitHub
          </ExternalLink>
        </p>
        <a className="button mt-6 bg-ground" href={profile.resume} download>
          Download resume
        </a>
        </div>
        <div data-power-anchor="butterfly" className="size-52 justify-self-center lg:mt-24 lg:size-72" />
      </div>
    </section>
  )
}

export function Disclaimer() {
  return (
    <div className="above-powers wrap pt-4 pb-24 text-sm text-muted">
      <p className="max-w-[90ch]">{disclaimer}</p>
    </div>
  )
}

export function Footer() {
  return (
    <footer className="overflow-x-clip">
      <CutEdge after="magatsumi" flip />
      <Disclaimer />
    </footer>
  )
}
