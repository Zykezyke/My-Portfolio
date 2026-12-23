import { useEffect, useState } from 'react'
import { NameForm } from '../../components/NameForm'
import { CutEdge } from '../../components/SectionParts'
import { bladeNames } from '../../content/sections'
import { usePlayer } from '../../hooks/usePlayer'
import { supabaseUrl } from '../../lib/supabase/config'
import { Disclaimer } from '../../sections/Contact'
import '../../styles/forge.css'
import { createForge, forgeSound, GROUND, strike } from './anvil'
import { Blank } from './Blank'
import { loadOptions, saveOption, type Option } from './options'
import { draw, pool, ROUND } from './questions'
import { Quiz } from './Quiz'
import { loadForgeResult, saveForgeResult, type ForgeResult } from './result'
import { Reasons, Result } from './Result'
import { score } from './scoring'
import { Stage } from './Stage'
import { Tracker } from './Tracker'

type Step = { name: 'start' } | { name: 'quiz'; at: number } | { name: 'result'; result: ForgeResult }

export default function ForgeApp() {
  const [step, setStep] = useState<Step>({ name: 'start' })
  const [questions, setQuestions] = useState(() => draw())
  const [answers, setAnswers] = useState<readonly number[]>([])
  const [last, setLast] = useState(loadForgeResult)
  const { player, lost, claim } = usePlayer()
  const [options, setOptions] = useState(loadOptions)

  useEffect(() => {
    document.title = step.name === 'result' ? `${bladeNames[step.result.blade]} | The Forge` : 'The Forge | Zyke R. Victoria'
  }, [step])

  const start = () => {
    setQuestions(draw(questions))
    setAnswers([])
    setStep({ name: 'quiz', at: 0 })
  }
  const choose = (at: number, choice: number) => {
    const next = [...answers.slice(0, at), choice, ...answers.slice(at + 1)]
    setAnswers(next)
    strike()
    if (at + 1 < questions.length) return setStep({ name: 'quiz', at: at + 1 })
    const result = score(questions, next)
    saveForgeResult(result)
    setLast(result)
    setStep({ name: 'result', result })
  }

  const setOption = (option: Option, on: boolean) => {
    setOptions({ ...options, [option]: on })
    saveOption(option, on)
  }

  const seeLast = last && (
    <button type="button" className="button bg-ground" onClick={() => setStep({ name: 'result', result: last })}>
      See my last blade
    </button>
  )

  return (
    <>
      <a href="#main" className="button button-primary fixed top-2 left-2 z-30 not-focus:sr-only">
        Skip to content
      </a>
      <header className="fixed inset-x-0 top-0 z-20 border-b border-divider bg-canvas">
        <div className="wrap flex h-16 items-center justify-between gap-4">
          <a href="/" className="font-display text-2xl font-extrabold">
            Zyke R. Victoria
          </a>
          <nav aria-label="Site">
            <a href="/" className="flex h-16 items-center text-base text-muted transition-colors duration-150 hover:text-text">
              Portfolio
            </a>
          </nav>
        </div>
      </header>
      <main id="main" tabIndex={-1} className="overflow-x-clip outline-none">
        {/* Keyed, so that every result opens a new stage */}
        {step.name === 'result' ? (
          <Stage key="result" blade={step.result.blade} edge={<CutEdge after={step.result.blade} label={bladeNames[step.result.blade]} />} below={<Reasons result={step.result} />}>
            <Result result={step.result} onAgain={player ? start : () => setStep({ name: 'start' })} />
          </Stage>
        ) : (
          <Stage
            key="quiz"
            blade="kumeyuri"
            power={createForge}
            ground={GROUND}
            sound={forgeSound}
            ambience="forge"
            anchor="anvil"
            edge={<Blank done={step.name === 'quiz' ? step.at : 0} of={ROUND} />}
            aside={step.name === 'quiz' && options.live && <Tracker questions={questions} answers={answers} />}
            below={<About made={step.name === 'quiz' ? step.at : 0} />}
          >
            {step.name === 'quiz' ? (
              <Quiz
                questions={questions}
                options={options}
                onOption={setOption}
                answers={answers}
                at={step.at}
                onAnswer={(choice) => choose(step.at, choice)}
                onBack={() => setStep(step.at ? { name: 'quiz', at: step.at - 1 } : { name: 'start' })}
              />
            ) : (
              <div>
                <h1 id="page-title" className="forge-name font-display font-black">
                  The Forge
                </h1>
                <p className="quiet mt-6 max-w-[36ch] text-2xl leading-snug">
                  Answer ten questions and find out which of six blades you’d carry.
                </p>
                {player ? (
                  <>
                    <p className="mt-8">
                      Forging as <strong className="text-accent">{player.name}</strong>
                    </p>
                    <div className="mt-3 flex flex-wrap gap-4">
                      <button type="button" className="button button-primary" onClick={start}>
                        Start forging
                      </button>
                      {seeLast}
                    </div>
                  </>
                ) : (
                  <div className="mt-8">
                    <NameForm claim={claim} onNamed={start} action="Start forging" lost={lost}>
                      {seeLast}
                    </NameForm>
                  </div>
                )}
              </div>
            )}
          </Stage>
        )}
      </main>
      <footer>
        <Disclaimer />
      </footer>
    </>
  )
}

function About({ made }: { made: number }) {
  return (
    <>
      <p className="mb-10 text-base text-muted">
        {made === 0 ? 'Your blade, not forged yet. It grows with every answer.' : `Your blade so far: ${made} of ${ROUND} lengths forged.`}
      </p>
      <div className="grid gap-x-16 gap-y-8 md:grid-cols-2">
        <div>
          <h2 className="forge-heading">How it picks</h2>
          <p className="mt-4 max-w-[46ch]">
            You get {ROUND} questions out of {pool.length}. Each answer adds 6 points, spread over one to three of seven traits.
            Each blade is tied to three traits, and the highest three win. The questions change, but the scoring never
            does: the same answers to them always forge the same blade.
          </p>
        </div>
        <div>
          <h2 className="forge-heading">Before you start</h2>
          <p className="mt-4 max-w-[46ch]">
            It’s for fun, not a personality test. Your last blade and username are kept in this browser.
              {supabaseUrl && ' The server keeps the username too, so nobody else can take it.'} Results mention
            powers from recent chapters of Kagurabachi, so expect spoilers.
          </p>
        </div>
      </div>
    </>
  )
}
