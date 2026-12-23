import { BladeOpener } from '../components/blades/BladeOpener'
import { Guard } from '../components/blades/Guard'
import { Lily } from '../components/motifs'
import { milestones } from '../content/profile'

export function Experience() {
  return (
    <section id="experience" data-blade="koyoi" aria-labelledby="experience-title" className="bg-ground">
      <BladeOpener blade="koyoi" name="Koyoi" after="magatsumi" flip />
      <div className="wrap section-pad">
        <div className="flex items-center justify-between gap-8">
          <h2 id="experience-title" className="max-w-[12ch]">
            Experience and achievements
          </h2>
          <Guard blade="koyoi" className="w-72 shrink-0 max-lg:w-52 max-md:hidden" />
        </div>
        <ol className="mt-14">
          {milestones.map((item) => (
            <li
              key={item.title}
              className="group grid grid-cols-[2.5rem_1fr] gap-x-5 md:grid-cols-[13rem_3rem_1fr] md:gap-x-8"
            >
              <p className="font-mono text-sm text-muted max-md:col-start-2 md:pt-3 md:text-right">{item.period}</p>
              <div className="flex flex-col items-center max-md:col-start-1 max-md:row-span-2 max-md:row-start-1">
                <Lily className="size-10 shrink-0 md:size-12" />
                <div className="w-px grow bg-divider group-last:hidden" />
              </div>
              <div className="pb-16 group-last:pb-0 max-md:pt-2 md:pt-1">
                <h3 className="text-4xl leading-none">{item.title}</h3>
                <p className="mt-2 font-semibold text-accent">{item.place}</p>
                <p className="mt-4 max-w-[60ch]">{item.body}</p>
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
