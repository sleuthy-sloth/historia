// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { getCivilization } from './content'
import { journeySpan, pathProgress, visibleEras } from './pathGrowth'
import type { Civilization, Era, Lesson } from './types'

// ---------------------------------------------------------------------------
// Tiny synthetic civilizations for states the real packs cannot reach
// (no real pack has lessons in more than its first era, so no real pack
// can ever be walked to the end).
// ---------------------------------------------------------------------------

function makeLesson(id: string): Lesson {
  return {
    id,
    title: `Lesson ${id}`,
    summary: 'A test lesson.',
    concepts: [{ id: `${id}-c1`, prompt: 'Q?', answer: 'A' }],
    steps: [{ id: `${id}-s1`, kind: 'reading', title: 'Reading', body: 'Some text.' }],
  }
}

function makeEra(
  id: string,
  title: string,
  startYear: number,
  endYear: number,
  lessonIds: string[],
): Era {
  return { id, title, startYear, endYear, summary: 'An era.', lessons: lessonIds.map(makeLesson) }
}

function makeCiv(id: string, eras: Era[]): Civilization {
  return {
    id,
    name: id,
    tagline: 'A test civilization.',
    intro: 'A longer intro paragraph for the test civilization, definitely over fifty characters long.',
    heroImage: 'images/civilizations/rome.webp',
    mascot: {
      name: 'Test Ruler',
      title: 'Ruler of Tests',
      image: 'images/mascots/augustus.webp',
      greeting: 'Hello.',
      encouragement: ['Well done.', 'Keep going.'],
      celebrate: ['Finished!'],
    },
    color: '#a44a24',
    spanLabel: '1000 BCE – 1000 CE',
    eras,
  }
}

describe('visibleEras', () => {
  it('first open: era 1 is current, everything else is ahead', () => {
    const rome = getCivilization('rome')!
    const { completed, current, future } = visibleEras(rome, new Set())
    expect(completed).toEqual([])
    expect(current?.id).toBe('rome-1')
    expect(current?.title).toBe('Kingdom & Early Republic')
    expect(future.map((e) => e.id)).toEqual(['rome-2', 'rome-3', 'rome-4', 'rome-5'])
  })

  it('mid-path: a partly finished era stays current', () => {
    const rome = getCivilization('rome')!
    const { completed, current, future } = visibleEras(rome, new Set(['rome-1-1', 'rome-1-2']))
    expect(completed).toEqual([])
    expect(current?.id).toBe('rome-1')
    expect(future).toHaveLength(4)
  })

  it('completing an era reveals the next one as current', () => {
    const rome = getCivilization('rome')!
    const done = new Set(['rome-1-1', 'rome-1-2', 'rome-1-3', 'rome-1-4'])
    const { completed, current, future } = visibleEras(rome, done)
    expect(completed.map((e) => e.id)).toEqual(['rome-1'])
    expect(current?.id).toBe('rome-2')
    expect(current?.title).toBe('Punic Wars & the Mediterranean')
    expect(future.map((e) => e.id)).toEqual(['rome-3', 'rome-4', 'rome-5'])
  })

  it('an empty era never counts as completed — it stays ahead until reached', () => {
    const egypt = getCivilization('egypt')!
    // Egypt's only lesson is in era 1; completing it must not skip era 2.
    const { completed, current, future } = visibleEras(egypt, new Set(['egypt-1-1']))
    expect(completed.map((e) => e.id)).toEqual(['egypt-1'])
    expect(current?.id).toBe('egypt-2')
    expect(current?.title).toBe('Old Kingdom')
    expect(current?.lessons).toHaveLength(0)
    expect(future).toHaveLength(5)
  })

  it('a civilization with no lessons at all starts with era 1 current', () => {
    const civ = makeCiv('empty', [
      makeEra('empty-1', 'First Era', -1000, -500, []),
      makeEra('empty-2', 'Second Era', -500, 0, []),
    ])
    const { completed, current, future } = visibleEras(civ, new Set())
    expect(completed).toEqual([])
    expect(current?.id).toBe('empty-1')
    expect(future.map((e) => e.id)).toEqual(['empty-2'])
  })

  it('all complete: every era is completed, no current, nothing ahead', () => {
    const civ = makeCiv('done', [
      makeEra('done-1', 'First Era', -1000, -1, ['done-1-1']),
      makeEra('done-2', 'Second Era', 1, 1000, ['done-2-1']),
    ])
    const done = new Set(['done-1-1', 'done-2-1'])
    const { completed, current, future } = visibleEras(civ, done)
    expect(completed.map((e) => e.id)).toEqual(['done-1', 'done-2'])
    expect(current).toBe(null)
    expect(future).toEqual([])
  })

  it('accepts a Map of completions as well as a Set', () => {
    const rome = getCivilization('rome')!
    const done = new Map([['rome-1-1', { lessonId: 'rome-1-1', completedAt: 1, bestScore: 100, attempts: 1 }]])
    const { current } = visibleEras(rome, done)
    expect(current?.id).toBe('rome-1')
  })
})

describe('journeySpan', () => {
  it('first open: first era start through the current era end', () => {
    const rome = getCivilization('rome')!
    expect(journeySpan(rome, visibleEras(rome, new Set()))).toBe('753 BCE – 264 BCE')
  })

  it('grows as eras complete', () => {
    const rome = getCivilization('rome')!
    const done = new Set(['rome-1-1', 'rome-1-2', 'rome-1-3', 'rome-1-4'])
    expect(journeySpan(rome, visibleEras(rome, done))).toBe('753 BCE – 133 BCE')
  })

  it('all complete: the full span of the civilization', () => {
    const civ = makeCiv('done', [
      makeEra('done-1', 'First Era', -1000, -1, ['done-1-1']),
      makeEra('done-2', 'Second Era', 1, 1000, ['done-2-1']),
    ])
    const done = new Set(['done-1-1', 'done-2-1'])
    expect(journeySpan(civ, visibleEras(civ, done))).toBe('1000 BCE – 1000 CE')
  })

  it('returns null for a civilization with no eras', () => {
    const civ = makeCiv('none', [])
    expect(journeySpan(civ, visibleEras(civ, new Set()))).toBe(null)
  })
})

describe('pathProgress', () => {
  it('counts done and total lessons', () => {
    const rome = getCivilization('rome')!
    expect(pathProgress(rome, new Set())).toEqual({ done: 0, total: 12 })
    expect(pathProgress(rome, new Set(['rome-1-1', 'rome-1-3']))).toEqual({ done: 2, total: 12 })
    expect(pathProgress(rome, new Set(['rome-1-1', 'rome-1-2', 'rome-1-3', 'rome-1-4']))).toEqual({
      done: 4,
      total: 12,
    })
  })
})
