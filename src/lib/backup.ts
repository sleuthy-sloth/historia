import { z } from 'zod'
import { getAllConceptProgress, getAllLessonCompletions } from './db'

/**
 * Progress backup — export to / import from a JSON file on the device.
 *
 * This is the local-only way to move progress between devices: export a
 * file in Settings, carry it over (AirDrop, email, Files), import it on
 * the other device. No account, no server. A self-hosted backend is a
 * separate later pass.
 */

export const lessonCompletionSchema = z.object({
  lessonId: z.string(),
  completedAt: z.number(),
  bestScore: z.number(),
  attempts: z.number(),
})

export const conceptRowSchema = z.object({
  conceptId: z.string(),
  lessonId: z.string(),
  intervalIndex: z.number(),
  streak: z.number(),
  nextReviewAt: z.number(),
  lastReviewedAt: z.number().nullable(),
  timesReviewed: z.number(),
  timesCorrect: z.number(),
})

export const progressSnapshotSchema = z.object({
  version: z.literal(1),
  lessons: z.array(lessonCompletionSchema),
  concepts: z.array(conceptRowSchema),
  exportedAt: z.number(),
})
export type ProgressSnapshot = z.infer<typeof progressSnapshotSchema>

/**
 * The progress document, shared by the file backup and server sync.
 * Same shape as the snapshot, without the export timestamp — the server
 * stamps its own `updatedAt` on the document it stores.
 */
export const progressDocSchema = z.object({
  version: z.literal(1),
  lessons: z.array(lessonCompletionSchema),
  concepts: z.array(conceptRowSchema),
})
export type ProgressDoc = z.infer<typeof progressDocSchema>

/** Strip the export timestamp from a snapshot to make a sync document. */
export function toProgressDoc(snapshot: ProgressSnapshot): ProgressDoc {
  return { version: 1, lessons: snapshot.lessons, concepts: snapshot.concepts }
}

/** Read the whole local progress store into a serializable snapshot. */
export async function serializeProgress(): Promise<ProgressSnapshot> {
  const [lessons, concepts] = await Promise.all([getAllLessonCompletions(), getAllConceptProgress()])
  return { version: 1, lessons, concepts, exportedAt: Date.now() }
}

/** Parse + validate snapshot JSON (used by file import). Throws on bad input. */
export function parseProgressSnapshot(text: string): ProgressSnapshot {
  const parsed: unknown = JSON.parse(text)
  return progressSnapshotSchema.parse(parsed)
}
