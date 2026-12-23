import { BladeOpener } from '../components/blades/BladeOpener'
import { disclaimer, profile } from '../content/profile'

export function Contact() {
  return (
    <section id="contact" data-blade="enten" aria-labelledby="contact-title" className="bg-ground">
      <BladeOpener blade="enten" name="Enten" after="koyoi" sheathed />
      <div className="wrap section-pad">
        <h2 id="contact-title">Contact</h2>
        <p className="mt-8 max-w-[44ch] text-xl">
          You can reach me by email. I’m based in {profile.location}.
        </p>
        <a
          href={`mailto:${profile.email}`}
          className="text-link mt-8 inline-block font-display text-[clamp(2rem,9vw,5rem)] leading-tight font-extrabold"
        >
          {profile.email}
        </a>
        <p className="mt-6">
          <a className="text-link inline-block py-2 font-semibold" href={profile.github}>
            See my code on GitHub
          </a>
        </p>
      </div>
    </section>
  )
}

export function Footer() {
  return (
    <footer className="wrap py-12 text-sm text-muted">
      <p className="max-w-[90ch]">{disclaimer}</p>
    </footer>
  )
}
