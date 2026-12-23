import { CutEdge, InspiredBy } from '../components/SectionParts'
import { skillGroups } from '../content/profile'

export function Skills() {
  return (
    <section id="skills" data-blade="magatsumi" aria-labelledby="skills-title" className="bg-ground">
      <CutEdge blade="magatsumi" after="tobimune" />
      <div className="above-powers wrap section-pad">
        <h2 id="skills-title">Skills</h2>
        <InspiredBy blade="magatsumi" className="mt-3" />
        <div data-power-anchor="grid" className="relative mt-20 mb-64">
  
          <div aria-hidden="true" className="max-md:hidden">
            <div data-power-anchor="butterfly" className="absolute top-1/2 left-1/2 size-52 -translate-1/2 lg:size-72" />
          </div>
          <ul className="grid auto-rows-fr gap-x-56 lg:gap-x-80 gap-y-12 md:grid-cols-2 md:gap-y-36">
            {skillGroups.map((group) => (
              <li key={group.name} className="quiet self-center">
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
      </div>
    </section>
  )
}
