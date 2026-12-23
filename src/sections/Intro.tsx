import portraitLarge from '../assets/zyke-960.webp'
import portraitSmall from '../assets/zyke-480.webp'
import { SwordMark } from '../components/SectionParts'
import { profile } from '../content/profile'

export function Intro() {
  return (
    <section id="intro" data-blade="enten" aria-labelledby="name" className="overflow-x-clip bg-ground pt-16">
      <div className="above-powers wrap grid items-end gap-x-8 gap-y-12 pt-12 md:min-h-[min(52rem,calc(100svh-4rem))] md:grid-cols-[1fr_minmax(0,24rem)] md:pt-0">
        <div className="self-center md:py-16">
          <h1 id="name" className="cut-name font-display font-black" aria-label={profile.name}>
            <span aria-hidden="true" className="cut-half cut-top">
              Zyke R.
              <br />
              Victoria
            </span>
            <span aria-hidden="true" className="cut-half cut-bottom">
              Zyke R.
              <br />
              Victoria
            </span>
            <svg className="kuro" viewBox="0 0 1000 90" aria-hidden="true">
              <path d="M0 52 Q520 -22 1000 34 Q520 100 0 52z" fill="var(--accent)" />
              <path d="M10 51 Q520 -12 985 35 Q520 88 10 51z" fill="var(--text)" />
              <path d="M24 50 Q520 0 960 36 Q520 76 24 50z" fill="var(--canvas)" />
            </svg>
          </h1>
          <p className="quiet mt-10 max-w-[34ch] text-2xl leading-snug">
            I’m an IT professional working in managed security services, with a background in UI/UX and
            application development.
          </p>
          <div className="mt-8 flex flex-wrap gap-4">
            <a className="button button-primary" href="#projects">
              See my projects
            </a>
            <a className="button bg-ground" href="#contact">
              Contact me
            </a>
          </div>
          <SwordMark blade="enten" className="mt-10" />
        </div>
        <div data-power-anchor="portrait" className="portrait relative z-10 mx-auto w-full max-w-96 md:h-[31rem]">
          <img
            src={portraitLarge}
            srcSet={`${portraitSmall} 480w, ${portraitLarge} 960w`}
            sizes="40rem"
            width={960}
            height={846}
            alt="Portrait of Zyke Victoria in a blue collared shirt"
            className="absolute bottom-0 h-[92%] w-full object-cover object-[50%_0] max-md:static max-md:h-96 max-md:pt-6"
          />
        </div>
      </div>
    </section>
  )
}
