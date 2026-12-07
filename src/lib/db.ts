import Dexie, { type Table } from 'dexie'
import {
  newConceptProgress,
  scheduleNextReview,
  type ConceptProgress,
} from './review'

/**
 * Historia's local store (IndexedDB via Dexie). Everything is on-device:
 * no account, no server, no sync. Progress survives offline use.
 * (A self-hosted backend is a separate later pass; nothing here talks
 * to any hosted service.)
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
// Progress-change notifications
// ---------------------------------------------------------------------------

/**
 * Listeners run after any local progress mutation (lesson completion,
 * concept seeding/review, reset, import). The sync engine subscribes to
 * schedule uploads; UI hooks subscribe to refresh. Local-only by design:
 * nothing here talks to a server.
 */
const progressListeners = new Set<() => void>()

export function onProgressChanged(listener: () => void): () => void {
  progressListeners.add(listener)
  return () => {
    progressListeners.delete(listener)
  }
}

function emitProgressChanged(): void {
  for (const listener of progressListeners) listener()
}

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
  emitProgressChanged()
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
  emitProgressChanged()
}

export async function getConceptProgress(conceptId: string): Promise<ConceptRow | undefined> {
  return db.concepts.get(conceptId)
}

export async function getAllConceptProgress(): Promise<ConceptRow[]> {
  return db.concepts.toArray()
}

/** When the learner finished a lesson or answered a review: the activity behind the day streak. */
export async function getActivityTimes(): Promise<number[]> {
  const [lessons, concepts] = await Promise.all([db.lessons.toArray(), db.concepts.toArray()])
  return [
    ...lessons.map((l) => l.completedAt),
    ...concepts.flatMap((c) => (c.lastReviewedAt === null ? [] : [c.lastReviewedAt])),
  ]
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
  emitProgressChanged()
}

/** Wipe all progress (Settings page). */
export async function resetAllProgress(): Promise<void> {
  await db.lessons.clear()
  await db.concepts.clear()
  emitProgressChanged()
}

/**
 * Replace the whole local progress store with a snapshot (file import).
 * Used only with validated snapshots. Pass `{ silent: true }` when the
 * replacement itself comes from a sync download — it is not a local
 * change, so it must not trigger an upload of the same document back.
 */
export async function replaceAllProgress(
  lessons: LessonCompletion[],
  concepts: ConceptRow[],
  options: { silent?: boolean } = {},
): Promise<void> {
  await db.transaction('rw', db.lessons, db.concepts, async () => {
    await db.lessons.clear()
    await db.concepts.clear()
    if (lessons.length > 0) await db.lessons.bulkAdd(lessons)
    if (concepts.length > 0) await db.concepts.bulkAdd(concepts)
  })
  if (!options.silent) emitProgressChanged()
}
