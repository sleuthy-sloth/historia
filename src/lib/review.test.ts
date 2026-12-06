// @vitest-environment node
import { describe, expect, it } from 'vitest'
import {
  DAY_MS,
  INTERVAL_STEPS_DAYS,
  daysUntilReview,
  isDue,
  newConceptProgress,
  scheduleNextReview,
} from './review'

describe('spaced review scheduling', () => {
  const now = new Date('2026-12-05T12:00:00Z').getTime()

  it('starts a fresh concept due in one day', () => {
    const p = newConceptProgress('c1', 'lesson-1', now)
    expect(p.intervalIndex).toBe(0)
    expect(p.streak).toBe(0)
    expect(p.nextReviewAt).toBe(now + 1 * DAY_MS)
    expect(isDue(p, now)).toBe(false)
    expect(isDue(p, now + 1 * DAY_MS)).toBe(true)
  })

  it('advances the interval ladder on correct recall', () => {
    let p = newConceptProgress('c1', 'lesson-1', now)
    p = scheduleNextReview(p, true, now)
    expect(p.intervalIndex).toBe(1)
    expect(p.streak).toBe(1)
    expect(p.nextReviewAt).toBe(now + INTERVAL_STEPS_DAYS[1] * DAY_MS)
    p = scheduleNextReview(p, true, now)
    expect(p.intervalIndex).toBe(2)
    expect(p.nextReviewAt).toBe(now + INTERVAL_STEPS_DAYS[2] * DAY_MS)
  })

  it('caps the interval at the longest step', () => {
    let p = newConceptProgress('c1', 'lesson-1', now)
    for (let i = 0; i < 20; i++) p = scheduleNextReview(p, true, now)
    expect(p.intervalIndex).toBe(INTERVAL_STEPS_DAYS.length - 1)
    expect(p.nextReviewAt).toBe(now + INTERVAL_STEPS_DAYS[INTERVAL_STEPS_DAYS.length - 1] * DAY_MS)
  })

  it('pulls the interval back to one day on a wrong answer', () => {
    let p = newConceptProgress('c1', 'lesson-1', now)
    p = scheduleNextReview(p, true, now)
    p = scheduleNextReview(p, true, now)
    expect(p.intervalIndex).toBe(2)
    p = scheduleNextReview(p, false, now)
    expect(p.intervalIndex).toBe(0)
    expect(p.streak).toBe(0)
    expect(p.nextReviewAt).toBe(now + 1 * DAY_MS)
    expect(p.timesReviewed).toBe(3)
    expect(p.timesCorrect).toBe(2)
  })

  it('reports days until review, negative when overdue', () => {
    const p = newConceptProgress('c1', 'lesson-1', now)
    expect(daysUntilReview(p, now)).toBe(1)
    expect(daysUntilReview(p, now + 3 * DAY_MS)).toBe(-2)
  })
})
