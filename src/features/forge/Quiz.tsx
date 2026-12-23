import { useEffect, useRef } from 'react'
import type { Option, Options } from './options'
import { gains, type Question } from './questions'
import { traitNames } from './results'

interface QuizProps {
  questions: readonly Question[]
  /** Chosen answers so far, by question. Going back keeps the later ones. */
  answers: readonly number[]
  at: number
  options: Options
  onOption: (option: Option, on: boolean) => void
  onAnswer: (choice: number) => void
  onBack: () => void
}

const switches: Record<Option, string> = { hints: 'Show what each answer adds', live: 'Show my traits live' }

export function Quiz({ questions, answers, at, options, onOption, onAnswer, onBack }: QuizProps) {
  const heading = useRef<HTMLHeadingElement>(null)
  const question = questions[at]!

  // The new question is read out, and the next Tab lands on its first answer
  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [at])

  return (
    <>
      <div key={at} className="forge-question">
        <h1 id="page-title" ref={heading} tabIndex={-1} className="question-title font-display font-extrabold outline-none">
          <span className="quiet mb-3 block w-fit font-sans text-lg leading-normal font-semibold text-accent">
            Question {at + 1} of {questions.length}
          </span>
          {question.text}
        </h1>
        <ul className="mt-6 grid max-w-2xl gap-3">
          {question.answers.map((answer, i) => (
            <li key={answer.text}>
              <button type="button" className="answer" aria-pressed={answers[at] === i} onClick={() => onAnswer(i)}>
                {answer.text}
                {options.hints && (
                  <span className="gains">
                    {gains(answer).map(([trait, points]) => (
                      <span key={trait}>
                        {' '}
                        {traitNames[trait]} <b>+{points}</b>
                      </span>
                    ))}
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      </div>
      <div className="mt-5 flex max-w-2xl flex-wrap items-center gap-x-6 gap-y-2">
        <button type="button" className="button bg-ground" onClick={onBack}>
          Back
        </button>
        {(Object.keys(switches) as Option[]).map((option) => (
          <label key={option} className="switch">
            <input type="checkbox" role="switch" checked={options[option]} onChange={(event) => onOption(option, event.target.checked)} />
            {switches[option]}
          </label>
        ))}
      </div>
    </>
  )
}
