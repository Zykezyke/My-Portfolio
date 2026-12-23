import { useEffect, useRef } from 'react'
import { questions } from './questions'

interface QuizProps {
  /** Chosen answers so far, by question. Going back keeps the later ones. */
  answers: readonly number[]
  at: number
  onAnswer: (choice: number) => void
  onBack: () => void
}

export function Quiz({ answers, at, onAnswer, onBack }: QuizProps) {
  const heading = useRef<HTMLHeadingElement>(null)
  const question = questions[at]!

  // The new question is read out, and the next Tab lands on its first answer
  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [at])

  return (
    <div key={at} className="forge-question">
      <h1 id="page-title" ref={heading} tabIndex={-1} className="question-title font-display font-extrabold outline-none">
        <span className="quiet mb-3 block w-fit font-sans text-lg leading-normal font-semibold text-accent">
          Question {at + 1} of {questions.length}
        </span>
        {question.text}
      </h1>
      <ul className="mt-8 grid max-w-2xl gap-3">
        {question.answers.map(({ text }, i) => (
          <li key={text}>
            <button type="button" className="answer" aria-pressed={answers[at] === i} onClick={() => onAnswer(i)}>
              {text}
            </button>
          </li>
        ))}
      </ul>
      <button type="button" className="button mt-6 bg-ground" onClick={onBack}>
        Back
      </button>
    </div>
  )
}
