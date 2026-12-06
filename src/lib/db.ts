import Dexie, { type Table } from 'dexie'
import {
  newConceptProgress,
  scheduleNextReview,
  type ConceptProgress,
} from './review'

/**
 * Historia's local store (IndexedDB via Dexie). Everything is on-device:
 * no account, no server, no sync. Progress survives offline use.
 */

export interface LessonCompletion {
  lessonId: string
  completedAt: number
  bestScore: number // 0-100
  attempts: number
}

export interface ConceptRow extends ConceptProgress {
  // ConceptProgress is the stored shape; this alias keeps Dexie typing tidy.
}

class HistoriaDB extends Dexie {
  lessons!: Table<LessonCompletion, string>
  concepts!: Table<ConceptRow, string>

  constructor() {
    super('historia')
    this.version(1).stores({
      lessons: 'lessonId',
      concepts: 'conceptId, lessonId, nextReviewAt',
    })
  }
}

export const db = new HistoriaDB()

// ---------------------------------------------------------------------------
// Lessons
// ---------------------------------------------------------------------------

export async function getLessonCompletion(lessonId: string): Promise<LessonCompletion | undefined> {
  return db.lessons.get(lessonId)
}

export async function getAllLessonCompletions(): Promise<LessonCompletion[]> {
  return db.lessons.toArray()
}

export async function recordLessonCompletion(
  lessonId: string,
  score: number,
  now: number = Date.now(),
): Promise<void> {
  const existing = await db.lessons.get(lessonId)
  await db.lessons.put({
    lessonId,
    completedAt: now,
    bestScore: Math.max(existing?.bestScore ?? 0, score),
    attempts: (existing?.attempts ?? 0) + 1,
  })
}

// ---------------------------------------------------------------------------
// Concepts (spaced review)
// ---------------------------------------------------------------------------

/** Seed review rows for a lesson's concepts the first time it is completed. */
export async function seedConceptsForLesson(
  lessonId: string,
  conceptIds: string[],
  conceptCorrect: Record<string, boolean>,
  now: number = Date.now(),
): Promise<void> {
  for (const conceptId of conceptIds) {
    const correct = conceptCorrect[conceptId] ?? false
    const existing = await db.concepts.get(conceptId)
    if (existing) {
      // Re-completing a lesson: treat the lesson outcome as a review.
      await db.concepts.put(scheduleNextReview(existing, correct, now))
    } else {
      // First encounter: the first review is due in 1 day either way.
      // The lesson outcome is recorded as the first review.
      const fresh = newConceptProgress(conceptId, lessonId, now)
      await db.concepts.put({
        ...fresh,
        streak: correct ? 1 : 0,
        timesReviewed: 1,
        timesCorrect: correct ? 1 : 0,
      })
    }
  }
}

export async function getConceptProgress(conceptId: string): Promise<ConceptRow | undefined> {
  return db.concepts.get(conceptId)
}

export async function getAllConceptProgress(): Promise<ConceptRow[]> {
  return db.concepts.toArray()
}

export async function getDueConcepts(now: number = Date.now()): Promise<ConceptRow[]> {
  return db.concepts.where('nextReviewAt').belowOrEqual(now).toArray()
}

export async function recordConceptReview(
  conceptId: string,
  correct: boolean,
  now: number = Date.now(),
): Promise<void> {
  const existing = await db.concepts.get(conceptId)
  if (!existing) return
  await db.concepts.put(scheduleNextReview(existing, correct, now))
}

/** Wipe all progress (Settings page). */
export async function resetAllProgress(): Promise<void> {
  await db.lessons.clear()
  await db.concepts.clear()
}
