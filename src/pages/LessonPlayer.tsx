import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import QuestionStepView from '../components/Questions'
import { getLesson, nextLessonOnPath } from '../lib/content'
import { recordLessonCompletion, seedConceptsForLesson } from '../lib/db'
import { checkAnswer, gradeLesson, scorePercent, type Answer } from '../lib/engine'
import type { QuestionStep, Step } from '../lib/types'

function isQuestion(step: Step): step is QuestionStep {
  return step.kind !== 'reading'
}

export default function LessonPlayer() {
  const { civId, lessonId } = useParams()
  const navigate = useNavigate()
  const found = civId && lessonId ? getLesson(civId, lessonId) : undefined

  const [stepIndex, setStepIndex] = useState(0)
  const [answers, setAnswers] = useState<Map<string, Answer>>(new Map())
  const [submitted, setSubmitted] = useState(false)
  const [lastCorrect, setLastCorrect] = useState<boolean | null>(null)
  const [finished, setFinished] = useState(false)
  const recordedRef = useRef(false)

  const lesson = found?.lesson
  const steps = useMemo(() => lesson?.steps ?? [], [lesson])
  const questions = useMemo(() => steps.filter(isQuestion), [steps])
  const step = steps[stepIndex]

  const result = useMemo(() => gradeLesson(questions, answers), [questions, answers])
  const nextLesson = civId && lessonId ? nextLessonOnPath(civId, lessonId) : undefined

  // When the lesson is finished, record completion and seed the review queue once.
  useEffect(() => {
    if (!finished || !lesson || recordedRef.current) return
    recordedRef.current = true
    void (async () => {
      await recordLessonCompletion(lesson.id, scorePercent(result))
      await seedConceptsForLesson(lesson.id, result.conceptIds, result.conceptCorrect)
    })()
  }, [finished, lesson, result])

  if (!found || !lesson) {
    return (
      <div>
        <p className="text-lg text-ink-soft">That lesson doesn&rsquo;t exist.</p>
        <Link to="/" className="btn-ghost mt-4">
          ← Back home
        </Link>
      </div>
    )
  }

  const handleQuestionSubmit = (stepToAnswer: QuestionStep, answer: Answer) => {
    const ok = checkAnswer(stepToAnswer, answer)
    setAnswers((prev) => new Map(prev).set(stepToAnswer.id, answer))
    setLastCorrect(ok)
    setSubmitted(true)
  }

  const goNext = () => {
    setSubmitted(false)
    setLastCorrect(null)
    if (stepIndex + 1 < steps.length) setStepIndex(stepIndex + 1)
    else setFinished(true)
  }

  const answeredCount = steps.slice(0, stepIndex).length + (submitted ? 1 : 0)
  const progressPct = steps.length === 0 ? 0 : Math.round((answeredCount / steps.length) * 100)

  if (finished) {
    const pct = scorePercent(result)
    return (
      <div>
        <div className="card px-6 py-8 text-center">
          <p className="font-serif text-5xl">🏛️</p>
          <h1 className="mt-2 font-serif text-3xl font-bold text-ink">Lesson complete</h1>
          <p className="mt-1 text-lg text-ink-soft">{lesson.title}</p>
          <p className="mt-4 font-serif text-4xl font-bold text-rust">
            {result.correct} / {result.totalQuestions}
          </p>
          <p className="text-sm text-ink-soft">
            {pct}% correct{result.wrongStepIds.length > 0 ? ` — ${result.wrongStepIds.length} to revisit in review` : ' — a clean run!'}
          </p>
          <div className="mx-auto mt-5 max-w-md rounded-xl bg-parchment-deep px-4 py-3 text-left text-sm">
            <p className="font-semibold">What you just met:</p>
            <ul className="list-disc pl-5">
              {lesson.concepts.map((c) => (
                <li key={c.id}>
                  {c.prompt} — <strong>{c.answer}</strong>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-ink-soft">
              These ideas will come back for a quick recall in a day or so — that&rsquo;s how they stick.
            </p>
          </div>
          <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
            {nextLesson && civId ? (
              <button type="button" className="btn-primary" onClick={() => navigate(`/lesson/${civId}/${nextLesson.id}`)}>
                Next lesson: {nextLesson.title} →
              </button>
            ) : null}
            <Link to={`/civ/${civId}`} className="btn-ghost">
              Back to the {found.civ.name} path
            </Link>
          </div>
        </div>
      </div>
    )
  }

  if (!step) return null

  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate(`/civ/${civId}`)}
          className="text-sm font-medium text-ink-soft hover:text-rust"
        >
          ✕ Exit lesson
        </button>
        <span className="text-sm font-medium text-ink-faint">
          Step {stepIndex + 1} of {steps.length}
        </span>
      </div>
      <div className="mb-6 h-2.5 w-full overflow-hidden rounded-full bg-parchment-deep">
        <div className="h-full rounded-full bg-rust transition-all" style={{ width: `${progressPct}%` }} />
      </div>

      <h1 className="font-serif text-3xl font-bold text-ink">{lesson.title}</h1>

      {step.kind === 'reading' ? (
        <div className="card mt-4 px-5 py-6">
          <h2 className="font-serif text-2xl font-bold text-ink">{step.title}</h2>
          {step.image && (
            <figure className="mt-4">
              <img
                src={step.image.url}
                alt={step.image.caption}
                loading="lazy"
                className="w-full rounded-xl"
                onError={(e) => {
                  ;(e.target as HTMLImageElement).style.display = 'none'
                }}
              />
              <figcaption className="mt-2 text-xs leading-relaxed text-ink-faint">
                {step.image.caption} <span className="italic">({step.image.credit})</span>
              </figcaption>
            </figure>
          )}
          {step.body.split('\n\n').map((para, i) => (
            <p key={i} className="mt-4 font-serif text-lg leading-relaxed text-ink">
              {para}
            </p>
          ))}
          <button type="button" className="btn-primary mt-6 w-full" onClick={goNext}>
            {stepIndex + 1 < steps.length ? 'Continue →' : 'Finish lesson'}
          </button>
        </div>
      ) : (
        <div className="card mt-4 px-5 py-6">
          <p className="font-serif text-xl font-bold leading-snug text-ink">
            {step.kind === 'true-false' ? step.statement : step.kind === 'fill-blank' ? step.question.replace('___', ' ______ ') : step.question}
          </p>
          <div className="mt-4">
            <QuestionStepView
              key={step.id}
              step={step}
              submitted={submitted}
              wasCorrect={lastCorrect}
              onSubmit={(answer) => handleQuestionSubmit(step, answer)}
            />
          </div>
          {submitted && (
            <div className={`mt-5 rounded-xl px-4 py-3 ${lastCorrect ? 'bg-green-100' : 'bg-red-100'}`}>
              <p className="font-bold">{lastCorrect ? '✓ Correct' : '✗ Not quite'}</p>
              <p className="mt-1 text-sm leading-relaxed">{step.explanation}</p>
              <button type="button" className="btn-primary mt-3 w-full" onClick={goNext}>
                {stepIndex + 1 < steps.length ? 'Continue →' : 'See your results'}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
