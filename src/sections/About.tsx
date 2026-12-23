import { BladeOpener } from '../components/blades/BladeOpener'
import { Guard } from '../components/blades/Guard'
import { profile } from '../content/profile'

const facts = [
  ['Now', 'Security Managed Services Associate at Accenture'],
  ['Studied', 'BS Information Technology, Cum Laude, University of Santo Tomas'],
  ['Based in', profile.location],
]

export function About() {
  return (
    <section id="about" data-blade="kuregumo" aria-labelledby="about-title" className="bg-ground">
      <BladeOpener blade="kuregumo" name="Kuregumo" after="enten" />
      <div className="wrap section-pad grid gap-12 md:grid-cols-[1.4fr_1fr] md:gap-20">
        <div>
          <h2 id="about-title">About</h2>
          <div className="mt-8 max-w-[58ch] space-y-5 text-xl">
            <p>
              I studied Information Technology at the University of Santo Tomas and graduated Cum Laude in
              2025. I now work at Accenture as a Security Managed Services Associate.
            </p>
            <p>
              Before security, I worked on building software: a camera-based fitness app that I
              managed and helped develop, websites for university projects, and UI/UX work as an intern.
            </p>
            <p>
              I like working through a problem carefully, documenting it well, and learning what I don’t
              know yet.
            </p>
          </div>
        </div>
        <div className="flex flex-col justify-between gap-12">
          <Guard blade="kuregumo" className="w-full max-w-88 max-md:mx-auto max-md:max-w-64" />
          <dl className="space-y-5">
            {facts.map(([term, detail]) => (
              <div key={term}>
                <dt className="text-base text-muted">{term}</dt>
                <dd className="font-semibold">{detail}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  )
}
