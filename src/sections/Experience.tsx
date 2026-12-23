import { CutEdge, InspiredBy } from '../components/SectionParts'
import { Lily } from '../components/motifs'
import { milestones } from '../content/profile'

export function Experience() {
  return (
    <section id="experience" data-blade="koyoi" aria-labelledby="experience-title" className="bg-ground">
      <CutEdge blade="koyoi" after="magatsumi" flip />
      <div className="above-powers wrap section-pad">
        <div className="flex items-center justify-between gap-8 max-md:flex-col max-md:items-start">
          <div>
            <h2 id="experience-title" className="max-w-[12ch]">
              Experience and achievements
            </h2>
            <InspiredBy blade="koyoi" className="mt-3" />
          </div>
          <div data-power-anchor="lily" className="size-96 shrink max-md:h-64 max-md:w-full" />
        </div>
        <ol className="mt-14">
          {milestones.map((item) => (
            <li
              key={item.title}
              className="group grid grid-cols-[2.5rem_1fr] gap-x-5 md:grid-cols-[13rem_3rem_1fr] md:gap-x-8"
            >
              <p className="quiet h-fit font-mono text-sm text-muted max-md:col-start-2 md:pt-3 md:text-right">{item.period}</p>
              <div className="flex flex-col items-center max-md:col-start-1 max-md:row-span-2 max-md:row-start-1">
                <Lily className="size-10 shrink-0 md:size-12" />
                <div className="w-px grow bg-divider group-last:hidden" />
              </div>
              <div className="pb-16 group-last:pb-0 max-md:pt-2 md:pt-1">
                <div className="quiet w-fit">
                <h3 className="text-4xl leading-none">{item.title}</h3>
                <p className="mt-2 font-semibold text-accent">{item.place}</p>
                <p className="mt-4 max-w-[60ch]">{item.body}</p>
                </div>
                {item.training && (
                  <ul className="mt-6 max-w-[64ch] space-y-5 rounded-md bg-tint p-6">
                    {item.training.map((course) => (
                      <li key={course.name}>
                        <p className="font-semibold">{course.name}</p>
                        <p className="text-base text-muted">{course.detail}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
