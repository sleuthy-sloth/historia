import type { FastifyInstance, FastifyRequest } from 'fastify'
import { z } from 'zod'
import type Database from 'better-sqlite3'
import { getProgress, putProgress } from './db.ts'
import type { UserRow } from './db.ts'
import { requireAuth, type AuthContext } from './auth.ts'

/**
 * Progress sync. The progress document mirrors exactly what the frontend
 * stores in IndexedDB (see src/lib/db.ts and src/lib/review.ts):
 *
 *   lessons: one row per completed lesson (best score kept, attempts counted)
 *   concepts: one row per concept met, with its spaced-review schedule
 *             (intervalIndex into [1, 3, 7, 14, 30, 60, 120] days)
 *
 * Sync is whole-document, last-write-wins: PUT replaces the stored
 * document and stamps updated_at with the server clock. The client keeps
 * its local copy as the source of truth and uploads when it has the newer
 * document; on sign-in it downloads the server copy when the server's
 * updated_at is newer than the last one it synced.
 *
 * {
 *   "version": 1,
 *   "lessons": [
 *     { "lessonId": "rome-1-1", "completedAt": 1764970000000, "bestScore": 90, "attempts": 2 }
 *   ],
 *   "concepts": [
 *     { "conceptId": "rome-founded-753", "lessonId": "rome-1-1", "intervalIndex": 2,
 *       "streak": 3, "nextReviewAt": 1765056400000, "lastReviewedAt": 1764970000000,
 *       "timesReviewed": 4, "timesCorrect": 3 }
 *   ]
 * }
 */

const lessonCompletionSchema = z.object({
  lessonId: z.string().min(1),
  completedAt: z.number().int(),
  bestScore: z.number().int().min(0).max(100),
  attempts: z.number().int().min(0),
})

const conceptProgressSchema = z.object({
  conceptId: z.string().min(1),
  lessonId: z.string().min(1),
  intervalIndex: z.number().int().min(0).max(6),
  streak: z.number().int().min(0),
  nextReviewAt: z.number().int(),
  lastReviewedAt: z.number().int().nullable(),
  timesReviewed: z.number().int().min(0),
  timesCorrect: z.number().int().min(0),
})

export const progressDocSchema = z.object({
  version: z.literal(1),
  lessons: z.array(lessonCompletionSchema),
  concepts: z.array(conceptProgressSchema),
})
export type ProgressDoc = z.infer<typeof progressDocSchema>

export const emptyProgressDoc: ProgressDoc = { version: 1, lessons: [], concepts: [] }

type AuthedRequest = FastifyRequest & { user: UserRow }

export function registerProgressRoutes(
  app: FastifyInstance,
  ctx: AuthContext & { db: Database.Database },
): void {
  app.get('/api/progress', { preHandler: requireAuth(ctx) }, async (request, reply) => {
    const user = (request as AuthedRequest).user
    const row = getProgress(ctx.db, user.id)
    if (!row) {
      return reply.send({ ...emptyProgressDoc, updatedAt: null })
    }
    return reply.send({ ...JSON.parse(row.data), updatedAt: row.updated_at })
  })

  app.put('/api/progress', { preHandler: requireAuth(ctx) }, async (request, reply) => {
    const user = (request as AuthedRequest).user
    const parsed = progressDocSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send({ error: { message: 'Invalid progress document.' } })
    }
    const updatedAt = Date.now()
    putProgress(ctx.db, user.id, JSON.stringify(parsed.data), updatedAt)
    return reply.send({ ...parsed.data, updatedAt })
  })
}
