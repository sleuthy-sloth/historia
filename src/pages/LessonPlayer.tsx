import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import Diagram from '../components/Diagram'
import Mascot from '../components/Mascot'
import QuestionStepView from '../components/Questions'
import ReadingStep from '../components/ReadingStep'
import { getLesson, heroImageUrl, nextLessonOnPath, pickLine, seedFromString, usePacks } from '../lib/content'
import { recordLessonCompletion, seedConceptsForLesson } from '../lib/db'
import { checkAnswer, gradeLesson, scorePercent, type Answer } from '../lib/engine'
import { type QuestionStep, type Step } from '../lib/types'

function isQuestion(step: Step): step is QuestionStep {
  // Diagram steps teach like reading steps — they are not questions.
  return step.kind !== 'reading' && step.kind !== 'diagram'
}

export default function LessonPlayer() {
  const { civId, lessonId } = useParams()
  const navigate = useNavigate()
  const { loading } = usePacks()
  const found = civId && lessonId ? getLesson(civId, lessonId) : undefined

  const [stepIndex, setStepIndex] = useState(0)
  const [answers, setAnswers] = useState<Map<string, Answer>>(new Map())
  const [submitted, setSubmitted] = useState(false)
  const [lastCorrect, setLastCorrect] = useState<boolean | null>(null)
  const [finished, setFinished] = useState(false)
  const [started, setStarted] = useState(false)
  const recordedRef = useRef(false)

  // The router reuses this component when moving between lessons, so reset
  // all per-lesson state the moment the lesson id changes (adjusting state
  // during render, so the new lesson never flashes the old one's screen).
  const [stateLessonId, setStateLessonId] = useState(lessonId)
  if (lessonId !== stateLessonId) {
    setStateLessonId(lessonId)
    setStepIndex(0)
    setAnswers(new Map())
    setSubmitted(false)
    setLastCorrect(null)
    setFinished(false)
    setStarted(false)
    recordedRef.current = false
  }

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
    if (loading) {
      return <p className="text-lg text-ink-soft">Loading that lesson…</p>
    }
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

  // The bar tracks where you are in the lesson (Step X of N), matching the
  // step dots below it — the mockups show 1/7 as 14%, 2/7 as 28%, 4/7 as 57%.
  const progressPct = steps.length === 0 ? 0 : Math.round(((stepIndex + 1) / steps.length) * 100)

  // -- Lesson complete: a proper celebration, not a score screen. ----------
  if (finished) {
    const pct = scorePercent(result)
    const celebrateLine = pickLine(found.civ.mascot.celebrate, seedFromString(lesson.id))
    return (
      <div>
        <div className="overflow-hidden rounded-2xl shadow-card">
          <img
            src={heroImageUrl(found.civ)}
            alt={`${found.civ.name} — ${found.civ.tagline}`}
            className="hero-img aspect-[16/9] w-full object-cover"
          />
        </div>
        <div className="card mt-4 px-6 py-8 text-center">
          <p className="check-pop mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-leaf text-3xl font-bold text-white">
            ✓
          </p>
          <h1 className="mt-3 font-serif text-3xl font-bold text-ink">Lesson complete</h1>
          <p className="mt-1 text-lg text-ink-soft">{lesson.title}</p>
          <Mascot civ={found.civ} size="large" speech={celebrateLine} className="mx-auto mt-5 max-w-md text-left" />
          <div className="mx-auto mt-5 grid max-w-md grid-cols-3 gap-2">
            <div className="min-w-0 rounded-xl bg-parchment-deep px-2 py-3">
              <p className="break-words font-serif text-lg font-bold text-rust sm:text-xl">
                {result.correct}/{result.totalQuestions}
              </p>
              <p className="text-xs text-ink-soft">answered right</p>
            </div>
            <div className="min-w-0 rounded-xl bg-parchment-deep px-2 py-3">
              <p className="break-words font-serif text-lg font-bold text-rust sm:text-xl">{lesson.concepts.length}</p>
              <p className="text-xs text-ink-soft">ideas to remember</p>
            </div>
            <div className="min-w-0 rounded-xl bg-parchment-deep px-2 py-3">
              <p className="break-words font-serif text-lg font-bold text-rust sm:text-xl">Tomorrow</p>
              <p className="text-xs text-ink-soft">first review</p>
            </div>
          </div>
          <p className="mt-3 text-sm text-ink-soft">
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
              These ideas will come back for a quick recall tomorrow — that&rsquo;s how they stick.
            </p>
          </div>
          <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
            {nextLesson && civId ? (
              <button type="button" className="btn-primary" onClick={() => navigate(`/lesson/${civId}/${nextLesson.id}`)}>
                Continue the journey: {nextLesson.title} →
              </button>
            ) : null}
            <Link to={`/civ/${civId}/path`} className="btn-ghost">
              Back to the {found.civ.name} path
            </Link>
          </div>
        </div>
      </div>
    )
  }

  // -- Setting the scene: a cinematic arrival screen. The hero art runs
  // full-bleed with the lesson title overlaid on it, and the mascot
  // greets the learner below before the lesson starts.
  if (!started) {
    return (
      <div>
        <div className="relative overflow-hidden rounded-2xl shadow-card">
          <img
            src={heroImageUrl(found.civ)}
            alt={`${found.civ.name} — ${found.civ.tagline}`}
            className="hero-img aspect-[4/3] w-full object-cover sm:aspect-[16/9]"
          />
          <div className="hero-shade absolute inset-0" aria-hidden="true" />
          <div className="absolute inset-x-0 top-0 flex items-center justify-between gap-3 p-3">
            <button
              type="button"
              onClick={() => navigate(`/civ/${civId}/path`)}
              className="shrink-0 whitespace-nowrap rounded-full bg-parchment-card/85 px-3 py-1 text-sm font-medium text-ink-soft hover:text-rust"
            >
              ✕ Exit
            </button>
            <span className="max-w-[62%] truncate whitespace-nowrap rounded-full bg-black/30 px-3 py-1 text-xs font-medium text-white">
              {found.era.title}
            </span>
          </div>
          <div className="absolute inset-x-0 bottom-0 px-5 pb-5">
            <p className="hero-eyebrow text-[11px] font-bold uppercase tracking-[0.22em] text-gold-light">
              {found.civ.name} · {found.era.title}
            </p>
            <h1 className="mt-1 font-serif text-4xl font-semibold leading-tight text-white">{lesson.title}</h1>
            <p className="mt-1 text-sm leading-snug text-gold-pale">{lesson.summary}</p>
          </div>
        </div>
        <div className="card mt-4 px-5 py-6 text-center">
          <Mascot civ={found.civ} size="small" speech={found.civ.mascot.greeting} className="text-left" />
          <p className="mt-4 text-sm text-ink-faint">
            {steps.length} steps · {questions.length} questions · {lesson.concepts.length} ideas to remember
          </p>
          <button type="button" className="btn-primary mt-5 w-full py-4 text-lg" onClick={() => setStarted(true)}>
            Start lesson →
          </button>
        </div>
        <p className="mt-4 text-center text-sm leading-relaxed text-ink-soft">{found.era.summary}</p>
      </div>
    )
  }

  if (!step) return null

  return (
    <div>
      <div className="mb-2 flex items-center gap-2">
        <Mascot civ={found.civ} size="tiny" />
        <h1 className="min-w-0 flex-1 truncate font-serif text-lg font-semibold text-ink">{lesson.title}</h1>
        <button
          type="button"
          onClick={() => navigate(`/civ/${civId}/path`)}
          aria-label="Exit lesson"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-parchment-line bg-parchment-card text-base leading-none text-ink-soft hover:text-rust"
        >
          ✕
        </button>
      </div>
      <p className="text-xs text-ink-faint">
        Step {stepIndex + 1} of {steps.length}
      </p>
      <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-parchment-deep">
        <div className="h-full rounded-full bg-gold transition-all" style={{ width: `${progressPct}%` }} />
      </div>
      <div className="mt-2 flex justify-center gap-1.5" aria-hidden="true">
        {steps.map((s, i) => (
          <span
            key={s.id}
            className={`h-2 w-2 rounded-full ${
              i < stepIndex ? 'bg-gold' : i === stepIndex ? 'step-dot-now bg-rust' : 'bg-parchment-line'
            }`}
          />
        ))}
      </div>

      {step.kind === 'reading' ? (
        <ReadingStep
          key={step.id}
          title={step.title}
          body={step.body}
          image={step.image}
          civ={found.civ}
          advanceLabel={stepIndex + 1 < steps.length ? 'Continue →' : 'Finish lesson'}
          onAdvance={goNext}
        />
      ) : step.kind === 'diagram' ? (
        <div className="card mt-4 px-5 py-6">
          <p className="text-xs font-semibold uppercase tracking-widest text-gold">A picture of how it worked</p>
          <h2 className="mt-1 font-serif text-2xl font-bold text-ink">{step.title}</h2>
          <div className="mt-4">
            <Diagram diagramId={step.diagramId} />
          </div>
          <p className="mt-3 text-base leading-relaxed text-ink-soft">{step.caption}</p>
          <button type="button" className="btn-primary mt-6 w-full" onClick={goNext}>
            {stepIndex + 1 < steps.length ? 'Continue →' : 'Finish lesson'}
          </button>
        </div>
      ) : (
        <div
          className={`card mt-4 px-5 py-6 ${
            submitted ? (lastCorrect ? 'feedback-correct' : 'feedback-wrong') : ''
          }`}
        >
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
              <p className="check-pop font-bold">{lastCorrect ? '✓ Correct' : '✗ Not quite'}</p>
              <p className="mt-1 text-sm leading-relaxed">{step.explanation}</p>
              {lastCorrect && (
                <p className="mt-3 flex items-center gap-2 text-sm italic leading-snug text-ink-soft">
                  <Mascot civ={found.civ} size="tiny" />
                  {pickLine(found.civ.mascot.encouragement, result.correct)}
                </p>
              )}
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
