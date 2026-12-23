import portraitLarge from '../assets/zyke-960.webp'
import portraitSmall from '../assets/zyke-480.webp'
import { Goldfish } from '../components/blades/shapes'
import { Sword } from '../components/blades/Sword'
import { profile } from '../content/profile'

export function Intro() {
  return (
    <section id="intro" data-blade="enten" aria-labelledby="name" className="relative overflow-x-clip bg-ground pt-16">
      <div className="wrap grid items-end gap-x-8 gap-y-12 pt-12 md:min-h-[min(52rem,calc(100svh-4rem))] relative md:grid-cols-[1fr_minmax(0,24rem)] md:pt-0">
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
            <svg className="hero-sword" viewBox="-110 -130 1710 260" aria-hidden="true">
              <g transform="translate(745 -34) rotate(-10.6) scale(-1 1) translate(-685 0)">
                <g className="sword-slide">
                  <Sword blade="enten" />
                </g>
              </g>
            </svg>
          </h1>
          <p className="mt-10 max-w-[34ch] text-2xl leading-snug">
            I’m an IT professional working in managed security services, with a background in UI/UX and
            application development.
          </p>
          <div className="mt-8 flex flex-wrap gap-4">
            <a className="button button-primary" href="#projects">
              See my projects
            </a>
            <a className="button" href="#contact">
              Contact me
            </a>
          </div>
        </div>
        <svg className="hero-pond max-xl:hidden" viewBox="0 0 336 260" aria-hidden="true">
          <g fill="none" stroke="var(--accent-2)" strokeWidth="1.5">
            <ellipse cx="190" cy="120" rx="58" ry="26" opacity=".6" />
            <ellipse cx="190" cy="120" rx="104" ry="48" opacity=".4" />
            <ellipse cx="190" cy="120" rx="152" ry="72" opacity=".22" />
          </g>
          <g className="hero-fish">
            <Goldfish transform="translate(212 92) rotate(-14) scale(1.25)" />
            <Goldfish transform="translate(120 186) rotate(-24) scale(.85)" body="var(--iron-light)" fins="var(--iron-light)" />
          </g>
        </svg>
        <div className="portrait relative z-10 mx-auto w-full max-w-96 md:h-[31rem]">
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
