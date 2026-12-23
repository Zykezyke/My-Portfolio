import portraitLarge from '../assets/zyke-960.webp'
import portraitSmall from '../assets/zyke-480.webp'
import { Slash } from '../components/motifs'
import { profile } from '../content/profile'

export function Intro() {
  return (
    <section id="intro" data-blade="enten" aria-labelledby="name" className="overflow-x-clip pt-16">
      <div className="wrap grid items-end gap-x-8 gap-y-12 pt-12 md:min-h-[min(52rem,calc(100svh-4rem))] md:grid-cols-[1fr_minmax(0,24rem)] md:pt-0">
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
            <Slash />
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
        <div className="portrait relative z-10 mx-auto w-full max-w-96 md:h-[34rem]">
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
