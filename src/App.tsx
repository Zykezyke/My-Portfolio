import { useEffect } from 'react'
import { Header } from './components/Header'
import { sections, type Blade } from './content/sections'
import { useActiveSection } from './hooks/useActiveSection'
import { Powers } from './powers/Powers'
import { About } from './sections/About'
import { Contact, Footer } from './sections/Contact'
import { Experience } from './sections/Experience'
import { Intro } from './sections/Intro'
import { Projects } from './sections/Projects'
import { Skills } from './sections/Skills'
import { prepare, prepareLater, setAmbience } from './sound/sound'

export function App() {
  const active = useActiveSection()
  // The sounds of the sections on either side are there before their visitor is. The rest wait until sound is heard
  useEffect(() => {
    const at = sections.findIndex(({ blade }) => blade === active.blade)
    const near: Blade[] = [at, at + 1, at - 1].flatMap((i) => sections[i]?.blade ?? [])
    prepare(near)
    prepareLater([...sections.map(({ blade }) => blade), ...near.map((blade) => `${blade}-loop`)])
  }, [active.blade])
  useEffect(() => {
    setAmbience(active.blade)
    return () => setAmbience(null)
  }, [active.blade])
  return (
    <>
      <a
        href="#main"
        className="button button-primary fixed top-2 left-2 z-30 not-focus:sr-only"
      >
        Skip to content
      </a>
      <Header activeId={active.id} />
      <main id="main" tabIndex={-1} className="overflow-x-clip outline-none">
        <Intro />
        <About />
        <Projects />
        <Skills />
        <Experience />
        <Contact />
      </main>
      <Footer />
      <Powers />
    </>
  )
}
