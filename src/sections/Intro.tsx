import { ExternalLink } from '../components/ExternalLink'
import { profile } from '../content/profile'
import portraitLarge from '../assets/zyke-960.webp'
import portraitSmall from '../assets/zyke-480.webp'

export function Intro() {
  return (
    <section id="intro" data-blade="enten" aria-labelledby="name" className="overflow-x-clip bg-ground pt-16">
      <div className="above-powers wrap grid items-center gap-x-16 gap-y-12 py-12 md:min-h-[min(48rem,calc(100svh-8rem-8vw))] md:grid-cols-[1fr_minmax(0,24rem)] md:py-4">
        <div>
          <h1 id="name" className="name font-display font-black">
            Zyke R. <br />
            Victoria
          </h1>
          <p className="quiet mt-8 max-w-[34ch] text-2xl leading-snug">
            I build web and mobile applications, and I work in managed security services at Accenture.
          </p>
          <div className="mt-8 flex flex-wrap gap-4">
            <a className="button button-primary" href="#projects">
              See my projects
            </a>
            <a className="button bg-ground" href="#contact">
              Contact me
            </a>
            <a className="button bg-ground" href={profile.resume} download>
              Download resume
            </a>
            <ExternalLink className="text-link inline-flex min-h-12 items-center px-2 font-semibold" href={profile.linkedin}>
              LinkedIn
            </ExternalLink>
          </div>
        </div>
        <div data-power-anchor="portrait" className="portrait aspect-square w-full max-w-96 max-md:max-w-80">
          <img
            src={portraitLarge}
            srcSet={`${portraitSmall} 480w, ${portraitLarge} 960w`}
            sizes="28rem"
            width={960}
            height={846}
            alt="Portrait of Zyke Victoria in a blue collared shirt"
            className="size-full object-cover object-bottom"
          />
        </div>
      </div>
    </section>
  )
}
