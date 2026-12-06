import type { QuestionStep } from './types'

/**
 * Pure lesson-engine helpers: answer checking and lesson grading.
 * No React, no storage — everything here is unit-testable.
 */

/** The learner's answer, shaped per question kind. */
export type Answer =
  | { kind: 'multiple-choice'; index: number }
  | { kind: 'ordering'; labels: string[] }
  | { kind: 'map'; region: string }
  | { kind: 'true-false'; value: boolean }
  | { kind: 'matching'; matches: Record<string, string> }
  | { kind: 'fill-blank'; text: string }
  | { kind: 'listen'; index: number }

/** Normalize free text for comparison: lowercase, trim, collapse spaces, drop punctuation. */
export function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // strip diacritics
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Check one answer against its step. Returns true when fully correct. */
export function checkAnswer(step: QuestionStep, answer: Answer): boolean {
  switch (step.kind) {
    case 'multiple-choice':
      return answer.kind === 'multiple-choice' && answer.index === step.correctIndex
    case 'listen':
      return answer.kind === 'listen' && answer.index === step.correctIndex
    case 'ordering': {
      if (answer.kind !== 'ordering') return false
      const correct = step.events.map((e) => e.label)
      return (
        answer.labels.length === correct.length &&
        answer.labels.every((label, i) => label === correct[i])
      )
    }
    case 'map':
      return answer.kind === 'map' && answer.region === step.correctRegion
    case 'true-false':
      return answer.kind === 'true-false' && answer.value === step.answer
    case 'matching': {
      if (answer.kind !== 'matching') return false
      return step.pairs.every((p) => answer.matches[p.left] === p.right)
    }
    case 'fill-blank': {
      if (answer.kind !== 'fill-blank') return false
      const given = normalizeText(answer.text)
      const accepted = [step.answer, ...(step.alternatives ?? [])].map(normalizeText)
      return given.length > 0 && accepted.includes(given)
    }
    default:
      return false
  }
}

/** Deterministic shuffle: same seed -> same order, so a step's option order
 *  is stable across re-renders within a session. */
export function seededShuffle<T>(items: T[], seed: string): T[] {
  const out = [...items]
  let h = 2166136261
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  for (let i = out.length - 1; i > 0; i--) {
    h = Math.imul(h ^ (h >>> 15), 2246822507)
    h = Math.imul(h ^ (h >>> 13), 3266489909)
    h ^= h >>> 16
    const j = Math.abs(h) % (i + 1)
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

export interface LessonResult {
  totalQuestions: number
  correct: number
  /** Step ids the learner got wrong, in order. */
  wrongStepIds: string[]
  /** Concept ids touched by this lesson's steps (for review seeding). */
  conceptIds: string[]
  /** Per-concept correctness, for review scheduling. */
  conceptCorrect: Record<string, boolean>
}

export function gradeLesson(
  questions: QuestionStep[],
  answers: Map<string, Answer>,
): LessonResult {
  let correct = 0
  const wrongStepIds: string[] = []
  const conceptCorrect: Record<string, boolean> = {}
  const conceptIds = new Set<string>()
  for (const q of questions) {
    const answer = answers.get(q.id)
    const ok = answer !== undefined && checkAnswer(q, answer)
    if (ok) correct++
    else wrongStepIds.push(q.id)
    if (q.conceptId) {
      conceptIds.add(q.conceptId)
      // A concept counts as known if every question tied to it was correct.
      conceptCorrect[q.conceptId] = (conceptCorrect[q.conceptId] ?? true) && ok
    }
  }
  return {
    totalQuestions: questions.length,
    correct,
    wrongStepIds,
    conceptIds: [...conceptIds],
    conceptCorrect,
  }
}

/** Score as a whole percent. */
export function scorePercent(result: LessonResult): number {
  if (result.totalQuestions === 0) return 0
  return Math.round((result.correct / result.totalQuestions) * 100)
}
