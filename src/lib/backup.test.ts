// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { parseProgressSnapshot, serializeProgress } from './backup'

/**
 * Progress backup files (Settings → Export / Import). Local only — no
 * account, no server. A bad file must be rejected, never half-restored.
 */

describe('progress backup', () => {
  it('serializes an empty local store', async () => {
    const snapshot = await serializeProgress()
    expect(snapshot.version).toBe(1)
    expect(snapshot.lessons).toEqual([])
    expect(snapshot.concepts).toEqual([])
    expect(typeof snapshot.exportedAt).toBe('number')
  })

  it('parses a valid snapshot', () => {
    const snapshot = parseProgressSnapshot(
      JSON.stringify({
        version: 1,
        lessons: [{ lessonId: 'rome-1-1', completedAt: 1000, bestScore: 80, attempts: 1 }],
        concepts: [],
        exportedAt: 1000,
      }),
    )
    expect(snapshot.lessons).toHaveLength(1)
    expect(snapshot.lessons[0].lessonId).toBe('rome-1-1')
  })

  it('rejects a bad snapshot file', () => {
    expect(() => parseProgressSnapshot('not json')).toThrow()
    expect(() => parseProgressSnapshot(JSON.stringify({ version: 2, lessons: [], concepts: [] }))).toThrow()
    expect(() =>
      parseProgressSnapshot(JSON.stringify({ version: 1, lessons: [{ lessonId: 'x' }], concepts: [] })),
    ).toThrow()
    expect(() => parseProgressSnapshot(JSON.stringify({ version: 1, lessons: [], concepts: 'nope' }))).toThrow()
  })
})
