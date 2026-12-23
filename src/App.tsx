import { useEffect } from 'react'
import { Header } from './components/Header'
import { useActiveSection } from './hooks/useActiveSection'
import { Powers } from './powers/Powers'
import { About } from './sections/About'
import { Contact, Footer } from './sections/Contact'
import { Experience } from './sections/Experience'
import { Intro } from './sections/Intro'
import { Projects } from './sections/Projects'
import { Skills } from './sections/Skills'
import { setAmbience } from './sound/sound'

export function App() {
  const active = useActiveSection()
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
