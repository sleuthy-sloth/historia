import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { allLessons, usePacks } from '../lib/content'
import { getAllConceptProgress, getDueConcepts, recordConceptReview, type ConceptRow } from '../lib/db'
import { daysUntilReview } from '../lib/review'

interface ConceptEntry {
  row: ConceptRow
  prompt: string
  answer: string
  lessonTitle: string
  civName: string
}

/** Concept id -> its definition and where it came from. */
function buildConceptIndex(): Map<string, { prompt: string; answer: string; lessonTitle: string; civName: string }> {
  const index = new Map<string, { prompt: string; answer: string; lessonTitle: string; civName: string }>()
  for (const { civ, lesson } of allLessons()) {
    for (const concept of lesson.concepts) {
      index.set(concept.id, { prompt: concept.prompt, answer: concept.answer, lessonTitle: lesson.title, civName: civ.name })
    }
  }
  return index
}

export default function Review() {
  const { packs } = usePacks()
  const [due, setDue] = useState<ConceptEntry[]>([])
  const [all, setAll] = useState<ConceptRow[]>([])
  const [loaded, setLoaded] = useState(false)
  const [current, setCurrent] = useState(0)
  const [revealed, setRevealed] = useState(false)
  const [reviewedCount, setReviewedCount] = useState(0)

  const load = async () => {
    const index = buildConceptIndex()
    const [dueRows, allRows] = await Promise.all([getDueConcepts(), getAllConceptProgress()])
    const entries = dueRows
      .map((row) => {
        const def = index.get(row.conceptId)
        if (!def) return null
        return { row, ...def }
      })
      .filter((e): e is ConceptEntry => e !== null)
    setDue(entries)
    setAll(allRows)
    setLoaded(true)
  }

  useEffect(() => {
    void load()
    // Rebuild when the pack list changes (server packs arriving after mount).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [packs])

  const entry = due[current]
  const nextInDays = useMemo(() => {
    if (all.length === 0) return null
    const soonest = Math.min(...all.map((r) => r.nextReviewAt))
    return daysUntilReview({ ...all[0], nextReviewAt: soonest } as ConceptRow)
  }, [all])

  const answer = async (correct: boolean) => {
    if (!entry) return
    await recordConceptReview(entry.row.conceptId, correct)
    setReviewedCount((n) => n + 1)
    setRevealed(false)
    setCurrent((c) => c + 1)
  }

  if (!loaded) return <p className="text-ink-soft">Loading your review queue…</p>

  if (all.length === 0) {
    return (
      <div>
        <h1 className="font-serif text-3xl font-bold text-ink">Review</h1>
        <div className="card mt-4 px-5 py-6">
          <p className="text-lg leading-relaxed text-ink-soft">
            Nothing to review yet. Complete a lesson and its key ideas will join your review queue —
            they&rsquo;ll come back a day later, then a few days later, so they actually stick.
          </p>
          <Link to="/" className="btn-primary mt-4">
            Start a lesson →
          </Link>
        </div>
      </div>
    )
  }

  if (!entry) {
    return (
      <div>
        <h1 className="font-serif text-3xl font-bold text-ink">Review</h1>
        <div className="card mt-4 px-5 py-6 text-center">
          <p className="font-serif text-4xl">🎉</p>
          <p className="mt-2 text-lg font-semibold text-ink">All caught up!</p>
          <p className="mt-1 text-ink-soft">
            {reviewedCount > 0 ? `You reviewed ${reviewedCount} idea${reviewedCount === 1 ? '' : 's'} just now. ` : ''}
            {nextInDays !== null && nextInDays > 0
              ? `Your next review is in about ${nextInDays} day${nextInDays === 1 ? '' : 's'}.`
              : 'Your next review is coming up soon.'}
          </p>
          <Link to="/" className="btn-primary mt-4">
            Back to the paths →
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div>
      <h1 className="font-serif text-3xl font-bold text-ink">Review</h1>
      <p className="mt-1 text-sm text-ink-soft">
        {due.length - current} of {due.length} due · {entry.civName} — {entry.lessonTitle}
      </p>
      <div className="card mt-4 px-5 py-6">
        <p className="text-sm font-semibold uppercase tracking-wide text-rust">Try to recall</p>
        <p className="mt-2 font-serif text-2xl font-bold leading-snug text-ink">{entry.prompt}</p>
        {!revealed ? (
          <button type="button" className="btn-primary mt-6 w-full" onClick={() => setRevealed(true)}>
            Show the answer
          </button>
        ) : (
          <div>
            <p className="mt-4 rounded-xl bg-parchment-deep px-4 py-3 font-serif text-xl text-ink">{entry.answer}</p>
            <p className="mt-4 text-sm font-medium text-ink-soft">Did you remember it?</p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button type="button" className="btn-primary" onClick={() => void answer(true)}>
                ✓ I remembered
              </button>
              <button type="button" className="btn-ghost py-3" onClick={() => void answer(false)}>
                ✗ I forgot
              </button>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-ink-faint">
              Remembered: this idea waits longer before coming back. Forgot: it comes back tomorrow.
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
