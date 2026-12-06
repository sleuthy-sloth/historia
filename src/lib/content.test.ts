// @vitest-environment node
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { CIVILIZATIONS, allLessons, getCivilization, heroImageUrl, mascotImageUrl, pickLine, seedFromString } from './content'
import { QUESTION_KINDS } from './types'

describe('civilization packs', () => {
  it('loads six civilizations', () => {
    expect(CIVILIZATIONS.map((c) => c.id)).toEqual([
      'rome',
      'egypt',
      'byzantium',
      'han',
      'persia',
      'greece',
    ])
    for (const civ of CIVILIZATIONS) {
      expect(civ.eras.length).toBeGreaterThanOrEqual(3)
    }
  })

  it('has unique lesson ids across all packs', () => {
    const ids = allLessons().map(({ lesson }) => lesson.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids.length).toBeGreaterThan(0)
  })

  it('has unique concept ids across all packs', () => {
    const ids = allLessons().flatMap(({ lesson }) => lesson.concepts.map((c) => c.id))
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('keeps eras chronological within each civilization', () => {
    for (const civ of CIVILIZATIONS) {
      for (let i = 0; i < civ.eras.length; i++) {
        const era = civ.eras[i]
        expect(era.startYear).toBeLessThanOrEqual(era.endYear)
        if (i > 0) expect(era.startYear).toBeGreaterThanOrEqual(civ.eras[i - 1].startYear)
      }
    }
  })

  it('gives every lesson at least one reading step and at least three question types', () => {
    for (const { lesson } of allLessons()) {
      const kinds = new Set(lesson.steps.map((s) => s.kind))
      expect(kinds.has('reading')).toBe(true)
      const questionKinds = [...kinds].filter((k) => (QUESTION_KINDS as readonly string[]).includes(k))
      expect(questionKinds.length).toBeGreaterThanOrEqual(3)
      expect(lesson.steps.length).toBeGreaterThanOrEqual(5)
      // Interleaved lessons split the reading into 2–3 chunks, so a lesson
      // can reach 9 steps (3 reading chunks + 6 questions), and diagram
      // steps add teaching steps on top — Egypt 1-1 reaches 10 with two
      // diagrams. The cap keeps lessons from growing unbounded.
      expect(lesson.steps.length).toBeLessThanOrEqual(10)
    }
  })

  it('gives every question a correct answer among its options', () => {
    for (const { lesson } of allLessons()) {
      for (const step of lesson.steps) {
        if (step.kind === 'multiple-choice' || step.kind === 'listen') {
          expect(step.correctIndex).toBeGreaterThanOrEqual(0)
          expect(step.correctIndex).toBeLessThan(step.options.length)
        }
        if (step.kind === 'listen') {
          expect(step.options[step.correctIndex]).toBe(step.word)
        }
        if (step.kind === 'ordering') {
          expect(step.events.length).toBeGreaterThanOrEqual(3)
        }
        if (step.kind === 'map') {
          expect(step.regions.length).toBeGreaterThanOrEqual(3)
          expect(step.regions).toContain(step.correctRegion)
        }
        if (step.kind === 'matching') {
          expect(step.pairs.length).toBeGreaterThanOrEqual(3)
        }
        if (step.kind === 'fill-blank') {
          expect(step.question).toContain('___')
          expect(step.answer.trim().length).toBeGreaterThan(0)
        }
        if (step.kind !== 'reading' && step.kind !== 'diagram') {
          // Diagram steps teach like reading steps: they carry no
          // explanation, so only question kinds are checked here.
          expect(step.explanation.trim().length).toBeGreaterThan(0)
        }
      }
    }
  })

  it('keeps step concept references pointing at real concepts', () => {
    for (const { lesson } of allLessons()) {
      const conceptIds = new Set(lesson.concepts.map((c) => c.id))
      for (const step of lesson.steps) {
        if (step.conceptId) expect(conceptIds.has(step.conceptId)).toBe(true)
      }
    }
  })

  it('only links images from Wikimedia Commons', () => {
    for (const { lesson } of allLessons()) {
      for (const step of lesson.steps) {
        if (step.kind === 'reading' && step.image) {
          expect(step.image.url).toMatch(/^https:\/\/(upload\.wikimedia\.org|commons\.wikimedia\.org)\//)
          expect(step.image.caption.trim().length).toBeGreaterThan(0)
          expect(step.image.credit.trim().length).toBeGreaterThan(0)
        }
      }
    }
  })
})

describe('Rome Era 1 (the fully written era)', () => {
  it('has four complete lessons', () => {
    const rome = getCivilization('rome')!
    const era1 = rome.eras[0]
    expect(era1.title).toBe('Kingdom & Early Republic')
    expect(era1.startYear).toBe(-753)
    expect(era1.endYear).toBe(-264)
    expect(era1.lessons.map((l) => l.id)).toEqual(['rome-1-1', 'rome-1-2', 'rome-1-3', 'rome-1-4'])
    for (const lesson of era1.lessons) {
      expect(lesson.steps.length).toBeGreaterThanOrEqual(6)
    }
  })

  it('covers the founding, the Republic, the orders, and Italy', () => {
    const rome = getCivilization('rome')!
    const titles = rome.eras[0].lessons.map((l) => l.title)
    expect(titles).toEqual([
      'The Founding of Rome',
      'The Republic Is Born',
      'The Struggle of the Orders',
      'Rome Takes Italy',
    ])
  })
})

describe('intro lessons (one per other civilization)', () => {
  it('gives each of the other five civilizations exactly one intro lesson in its first era', () => {
    for (const id of ['egypt', 'byzantium', 'han', 'persia', 'greece']) {
      const civ = getCivilization(id)!
      expect(civ.eras[0].lessons.length).toBe(1)
      for (const era of civ.eras.slice(1)) {
        expect(era.lessons.length).toBe(0)
      }
    }
  })
})

describe('intros and hero art', () => {
  it('gives every civilization a distinct opening line and a full intro paragraph', () => {
    const taglines = new Set<string>()
    for (const civ of CIVILIZATIONS) {
      expect(civ.tagline.trim().length).toBeGreaterThan(0)
      expect(civ.intro.trim().length).toBeGreaterThan(50)
      expect(civ.intro).not.toBe(civ.tagline)
      taglines.add(civ.tagline)
    }
    expect(taglines.size).toBe(CIVILIZATIONS.length)
  })

  it('gives every civilization hero art that exists on disk', () => {
    for (const civ of CIVILIZATIONS) {
      const rel = civ.heroImage ?? `images/civilizations/${civ.id}.webp`
      expect(rel).toMatch(/^images\/civilizations\/[a-z]+\.webp$/)
      const file = fileURLToPath(new URL(`../../public/${rel}`, import.meta.url))
      expect(existsSync(file)).toBe(true)
      expect(heroImageUrl(civ)).toContain(rel)
    }
  })
})

describe('mascots', () => {
  it('gives every civilization a mascot with a name, title, greeting, and lines', () => {
    for (const civ of CIVILIZATIONS) {
      expect(civ.mascot.name.trim().length).toBeGreaterThan(0)
      expect(civ.mascot.title.trim().length).toBeGreaterThan(0)
      expect(civ.mascot.greeting.trim().length).toBeGreaterThan(0)
      expect(civ.mascot.encouragement.length).toBeGreaterThanOrEqual(2)
      expect(civ.mascot.celebrate.length).toBeGreaterThanOrEqual(1)
      for (const line of [...civ.mascot.encouragement, ...civ.mascot.celebrate]) {
        expect(line.trim().length).toBeGreaterThan(0)
      }
    }
  })

  it('gives every mascot distinct art that exists on disk', () => {
    const images = new Set<string>()
    for (const civ of CIVILIZATIONS) {
      expect(civ.mascot.image).toMatch(/^images\/mascots\/[a-z]+\.webp$/)
      const file = fileURLToPath(new URL(`../../public/${civ.mascot.image}`, import.meta.url))
      expect(existsSync(file)).toBe(true)
      expect(mascotImageUrl(civ)).toContain(civ.mascot.image)
      images.add(civ.mascot.image)
    }
    expect(images.size).toBe(CIVILIZATIONS.length)
  })

  it('names the expected ruler for each civilization', () => {
    const names: Record<string, string> = {
      rome: 'Augustus',
      egypt: 'Cleopatra',
      byzantium: 'Justinian',
      han: 'Emperor Wu',
      persia: 'Cyrus the Great',
      greece: 'Alexander the Great',
    }
    for (const civ of CIVILIZATIONS) {
      expect(civ.mascot.name).toBe(names[civ.id])
    }
  })

  it('rotates lines deterministically', () => {
    const lines = ['a', 'b', 'c']
    expect(pickLine(lines, 0)).toBe('a')
    expect(pickLine(lines, 1)).toBe('b')
    expect(pickLine(lines, 3)).toBe('a')
    expect(pickLine(lines, 4)).toBe('b')
    expect(pickLine(lines, -1)).toBe('b')
    expect(pickLine([], 0)).toBe('')
    expect(seedFromString('rome-1-1')).toBe(seedFromString('rome-1-1'))
    expect(seedFromString('rome-1-1')).not.toBe(seedFromString('rome-1-2'))
  })
})
