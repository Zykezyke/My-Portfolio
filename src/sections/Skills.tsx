import { Web } from '../components/motifs'
import { skillGroups } from '../content/profile'

export function Skills() {
  return (
    <section id="skills" data-blade="magatsumi" aria-labelledby="skills-title" className="bg-surface">
      <div className="wrap section-pad">
        <h2 id="skills-title">Skills</h2>
        <div className="relative mt-14">
          {/* Threads run out from the web and divide the groups */}
          <div aria-hidden="true" className="max-md:hidden">
            <div className="absolute inset-y-0 left-1/2 w-px bg-divider" />
            <div className="absolute inset-x-0 top-1/2 h-px bg-divider" />
            <Web className="absolute top-1/2 left-1/2 size-36 -translate-1/2" />
          </div>
          <ul className="grid auto-rows-fr gap-x-40 gap-y-12 md:grid-cols-2 md:gap-y-36">
            {skillGroups.map((group) => (
              <li key={group.name} className="max-md:border-l-2 max-md:border-accent max-md:pl-5">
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
