import { CutEdge } from '../components/SectionParts'
import { skillGroups } from '../content/profile'

export function Skills() {
  return (
    <section id="skills" data-blade="kumeyuri" aria-labelledby="skills-title" className="bg-ground">
      <CutEdge after="tobimune" />
      {/* banquet.ts swaps this for a blurred, swaying copy while the opening plays */}
      <div className="above-powers wrap section-pad" data-tipsy="">
        <div className="flex items-center justify-between gap-8 max-md:flex-col max-md:items-start">
          <h2 id="skills-title">Skills</h2>
          <div data-power-anchor="stage" className="shrink max-md:h-96 max-md:w-full md:aspect-[22/17] md:h-[min(34rem,46svh,44vw)]" />
        </div>
        <ul className="mt-12 grid gap-x-20 gap-y-12 md:grid-cols-2 md:gap-y-20">
          {skillGroups.map((group) => (
            <li key={group.name} className="quiet">
              <h3 className="text-4xl leading-none text-accent">{group.name}</h3>
              <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-xl font-semibold">
                {group.skills.map((skill) => (
                  <li key={skill}>{skill}</li>
                ))}
              </ul>
              <p className="mt-4 max-w-[46ch] text-muted">{group.note}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
