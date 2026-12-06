// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest'
import {
  db,
  getAllConceptProgress,
  getDueConcepts,
  getLessonCompletion,
  onProgressChanged,
  recordConceptReview,
  recordLessonCompletion,
  replaceAllProgress,
  resetAllProgress,
  seedConceptsForLesson,
} from './db'

describe('progress store (Dexie + fake-indexeddb)', () => {
  beforeEach(async () => {
    await resetAllProgress()
  })

  it('records lesson completion and keeps the best score', async () => {
    await recordLessonCompletion('rome-1-1', 80)
    await recordLessonCompletion('rome-1-1', 60)
    const row = await getLessonCompletion('rome-1-1')
    expect(row?.bestScore).toBe(80)
    expect(row?.attempts).toBe(2)
  })

  it('seeds concepts from a lesson and surfaces them as due the next day', async () => {
    const now = new Date('2026-12-05T12:00:00Z').getTime()
    await seedConceptsForLesson('rome-1-1', ['c1', 'c2'], { c1: true, c2: false }, now)
    const all = await getAllConceptProgress()
    expect(all.map((r) => r.conceptId).sort()).toEqual(['c1', 'c2'])
    // Nothing due right now.
    expect(await getDueConcepts(now)).toEqual([])
    // Both due after a day.
    const due = await getDueConcepts(now + 25 * 60 * 60 * 1000)
    expect(due.map((r) => r.conceptId).sort()).toEqual(['c1', 'c2'])
  })

  it('advances a concept on correct review and pulls it back on wrong', async () => {
    const now = new Date('2026-12-05T12:00:00Z').getTime()
    await seedConceptsForLesson('rome-1-1', ['c1'], { c1: true }, now)
    const before = (await getAllConceptProgress())[0]
    await recordConceptReview('c1', true, now + 2 * 24 * 60 * 60 * 1000)
    const after = (await getAllConceptProgress())[0]
    expect(after.intervalIndex).toBeGreaterThan(before.intervalIndex)
    await recordConceptReview('c1', false, now + 3 * 24 * 60 * 60 * 1000)
    const reset = (await getAllConceptProgress())[0]
    expect(reset.intervalIndex).toBe(0)
    expect(reset.streak).toBe(0)
  })

  it('clears everything on reset', async () => {
    await recordLessonCompletion('rome-1-1', 100)
    await seedConceptsForLesson('rome-1-1', ['c1'], { c1: true })
    await resetAllProgress()
    expect(await db.lessons.count()).toBe(0)
    expect(await db.concepts.count()).toBe(0)
  })

  it('notifies listeners when progress changes, and stops after unsubscribe', async () => {
    let count = 0
    const off = onProgressChanged(() => {
      count += 1
    })
    await recordLessonCompletion('rome-1-1', 80)
    expect(count).toBe(1)
    await seedConceptsForLesson('rome-1-1', ['c1'], { c1: true })
    expect(count).toBe(2)
    await recordConceptReview('c1', true)
    expect(count).toBe(3)
    off()
    await recordLessonCompletion('rome-1-1', 90)
    expect(count).toBe(3)
  })

  it('does not notify on a silent replace (sync download)', async () => {
    let count = 0
    const off = onProgressChanged(() => {
      count += 1
    })
    await replaceAllProgress([], [], { silent: true })
    expect(count).toBe(0)
    await replaceAllProgress([], [])
    expect(count).toBe(1)
    off()
  })
})
