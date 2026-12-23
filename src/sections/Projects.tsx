import exercises from '../assets/formfix/exercises.webp'
import feedback from '../assets/formfix/feedback.webp'
import journal from '../assets/formfix/journal.webp'
import planner from '../assets/formfix/planner.webp'
import timer from '../assets/formfix/timer.webp'
import { CutEdge, InspiredBy } from '../components/SectionParts'
import { Feather } from '../components/motifs'
import { formfix, otherProjects } from '../content/profile'

const screens = [
  { src: planner, alt: 'Planner screen with a button for each day of the week', caption: 'Plan the week' },
  { src: exercises, alt: 'Exercise list showing push up, lunge and squat with difficulty levels', caption: 'Choose an exercise' },
  { src: timer, alt: 'Push up timer paused at 16 seconds', caption: 'Work out with a timer' },
  { src: feedback, alt: 'Completed workout screen with written advice on push-up form', caption: 'Get feedback on form' },
  { src: journal, alt: 'Recent activity list with repetitions, dates and durations', caption: 'Look back in the journal' },
]

export function Projects() {
  return (
    <section id="projects" data-blade="tobimune" aria-labelledby="projects-title" className="bg-ground">
      <CutEdge blade="tobimune" after="kuregumo" flip />
      <div className="above-powers wrap section-pad">
        <div className="flex items-center justify-between gap-8 max-md:flex-col max-md:items-start">
          <div>
            <h2 id="projects-title">Projects</h2>
            <InspiredBy blade="tobimune" className="mt-3" />
          </div>
          <div data-power-anchor="owl" className="h-56 w-[30rem] shrink max-md:h-36 max-md:w-full" />
        </div>

        <article aria-labelledby="formfix-title" className="mt-12">
          <div className="grid gap-x-16 gap-y-8 md:grid-cols-[1fr_1.2fr]">
            <div className="quiet h-fit">
              <h3 id="formfix-title" className="text-6xl leading-none text-accent">
                {formfix.name}
              </h3>
              <p className="mt-3 font-semibold">{formfix.role}</p>
              <p className="font-mono text-sm text-muted">{formfix.year}</p>
              <p className="mt-6 text-xl">{formfix.summary}</p>
              <a className="button mt-8" href={formfix.github}>
                View FormFix on GitHub
              </a>
            </div>
            <div className="quiet h-fit">
              <h4 className="text-xl font-bold">What I did</h4>
              <ul className="mt-4 space-y-4">
                {formfix.contributions.map((item) => (
                  <li key={item} className="border-l-2 border-accent pl-4">
                    {item}
                  </li>
                ))}
              </ul>
              <h4 className="mt-8 text-xl font-bold">Built with</h4>
              <p className="mt-2 font-mono text-sm leading-relaxed text-muted">{formfix.tech.join(', ')}</p>
              <p className="mt-6 text-base text-muted">
                University capstone project. Full title: “{formfix.fullTitle}.”
              </p>
            </div>
          </div>

          <ul
            aria-label="FormFix screenshots"
            tabIndex={0}
            className="mt-14 flex snap-x lg:pb-14 gap-6 overflow-x-auto max-lg:pb-4 max-lg:-mx-5 max-lg:px-5 lg:grid lg:grid-cols-5"
          >
            {screens.map(({ src, alt, caption }) => (
              <li key={caption} className="w-52 shrink-0 snap-center lg:w-auto lg:even:translate-y-10">
                <figure>
                  <img src={src} alt={alt} width={480} height={932} loading="lazy" className="w-full rounded-2xl border border-divider" />
                  <figcaption className="mt-3 text-base text-muted">{caption}</figcaption>
                </figure>
              </li>
            ))}
          </ul>
        </article>

        {otherProjects.map((project) => (
          <div key={project.name}>
            <div className="py-14">
              <Feather />
            </div>
            <article className="quiet grid gap-x-16 gap-y-4 md:grid-cols-[1fr_1.2fr]">
              <div>
                <h3 className="text-4xl leading-none">{project.name}</h3>
                <p className="mt-3 font-semibold">{project.role}</p>
                <p className="font-mono text-sm text-muted">{project.year}</p>
              </div>
              <div>
                <p className="max-w-[58ch]">{project.summary}</p>
                {project.github && (
                  <a className="text-link mt-4 inline-block py-2 font-semibold" href={project.github}>
                    View the Selene website on GitHub
                  </a>
                )}
              </div>
            </article>
          </div>
        ))}
      </div>
    </section>
  )
}
