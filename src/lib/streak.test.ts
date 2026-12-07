// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { currentStreak } from './streak'

/** Local noon on the given day, so timezone edges never move it to another day. */
const day = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12).getTime()

describe('currentStreak', () => {
  const today = day(2026, 12, 6)

  it('is zero with no activity', () => {
    expect(currentStreak([], today)).toBe(0)
  })

  it('counts consecutive days ending today', () => {
    const times = [day(2026, 12, 6), day(2026, 12, 5), day(2026, 12, 4), day(2026, 12, 2)]
    expect(currentStreak(times, today)).toBe(3)
  })

  it('keeps yesterday\'s run alive until today has activity', () => {
    const times = [day(2026, 12, 5), day(2026, 12, 4)]
    expect(currentStreak(times, today)).toBe(2)
  })

  it('counts several activities on one day once', () => {
    const times = [day(2026, 12, 6), day(2026, 12, 6) + 3_600_000, day(2026, 12, 5)]
    expect(currentStreak(times, today)).toBe(2)
  })

  it('is zero when the last activity is older than yesterday', () => {
    expect(currentStreak([day(2026, 12, 4)], today)).toBe(0)
  })
})
