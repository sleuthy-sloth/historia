/**
 * Spaced review, kept deliberately simple (SM-2-lite).
 *
 * A concept has an interval in days and a streak. Answering correctly
 * advances the interval along [1, 3, 7, 14, 30, 60, 120] days; answering
 * wrong resets it to 1 day. The next review date is computed from "now"
 * so the queue is honest about what is due.
 */

export const INTERVAL_STEPS_DAYS = [1, 3, 7, 14, 30, 60, 120] as const
export const DAY_MS = 24 * 60 * 60 * 1000

export interface ConceptProgress {
  conceptId: string
  lessonId: string
  /** Index into INTERVAL_STEPS_DAYS (0 = 1 day). */
  intervalIndex: number
  streak: number
  nextReviewAt: number // epoch ms
  lastReviewedAt: number | null
  timesReviewed: number
  timesCorrect: number
}

/** Fresh progress for a concept the learner has just met in a lesson. */
export function newConceptProgress(
  conceptId: string,
  lessonId: string,
  now: number = Date.now(),
): ConceptProgress {
  return {
    conceptId,
    lessonId,
    intervalIndex: 0,
    streak: 0,
    nextReviewAt: now + INTERVAL_STEPS_DAYS[0] * DAY_MS,
    lastReviewedAt: null,
    timesReviewed: 0,
    timesCorrect: 0,
  }
}

/**
 * Advance a concept's schedule after a review.
 * correct=true: streak+1, move one step up the interval ladder (capped).
 * correct=false: streak resets, interval drops back to 1 day.
 */
export function scheduleNextReview(
  progress: ConceptProgress,
  correct: boolean,
  now: number = Date.now(),
): ConceptProgress {
  const intervalIndex = correct
    ? Math.min(progress.intervalIndex + 1, INTERVAL_STEPS_DAYS.length - 1)
    : 0
  const days = INTERVAL_STEPS_DAYS[intervalIndex]
  return {
    ...progress,
    intervalIndex,
    streak: correct ? progress.streak + 1 : 0,
    nextReviewAt: now + days * DAY_MS,
    lastReviewedAt: now,
    timesReviewed: progress.timesReviewed + 1,
    timesCorrect: progress.timesCorrect + (correct ? 1 : 0),
  }
}

/** Is this concept due for review at `now`? */
export function isDue(progress: ConceptProgress, now: number = Date.now()): boolean {
  return progress.nextReviewAt <= now
}

/** Days (rounded) until the next review; negative when overdue. */
export function daysUntilReview(progress: ConceptProgress, now: number = Date.now()): number {
  return Math.round((progress.nextReviewAt - now) / DAY_MS)
}
