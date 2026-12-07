/**
 * The optional day streak: how many calendar days in a row the learner has
 * learned something (a lesson finished or a review answered). Days are local
 * calendar days. A streak is not lost until the day is over, so today with
 * no activity yet still counts yesterday's run.
 */

/** A local calendar day, e.g. "2026-12-06". */
export function dayKey(ms: number): string {
  const d = new Date(ms)
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${month}-${day}`
}

/** Consecutive active days ending today, or yesterday if today has no activity yet. */
export function currentStreak(activityTimes: number[], now: number = Date.now()): number {
  const days = new Set(activityTimes.map(dayKey))
  const cursor = new Date(now)
  if (!days.has(dayKey(cursor.getTime()))) cursor.setDate(cursor.getDate() - 1)
  let streak = 0
  while (days.has(dayKey(cursor.getTime()))) {
    streak++
    cursor.setDate(cursor.getDate() - 1)
  }
  return streak
}
