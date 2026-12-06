import { civilizationSchema, type Civilization, type Era, type Lesson } from './types'
import rome from '../data/civilizations/rome.json'
import egypt from '../data/civilizations/egypt.json'
import byzantium from '../data/civilizations/byzantium.json'
import han from '../data/civilizations/han.json'
import persia from '../data/civilizations/persia.json'
import greece from '../data/civilizations/greece.json'

/**
 * Content packs. Each civilization is one JSON file validated at load with
 * Zod — a bad pack fails loudly at startup instead of crashing mid-lesson.
 *
 * To add a new empire: add src/data/civilizations/<id>.json and one line
 * in the `rawPacks` array below. No code changes needed.
 */

const rawPacks: unknown[] = [rome, egypt, byzantium, han, persia, greece]

function loadPacks(): Civilization[] {
  return rawPacks.map((raw, i) => {
    const parsed = civilizationSchema.safeParse(raw)
    if (!parsed.success) {
      const issues = parsed.error.issues.map((iss) => `${iss.path.join('.')}: ${iss.message}`)
      throw new Error(`Invalid civilization pack at index ${i}:\n${issues.join('\n')}`)
    }
    return parsed.data
  })
}

export const CIVILIZATIONS: Civilization[] = loadPacks()

export function getCivilization(id: string): Civilization | undefined {
  return CIVILIZATIONS.find((c) => c.id === id)
}

export function getEra(civ: Civilization, eraId: string): Era | undefined {
  return civ.eras.find((e) => e.id === eraId)
}

export function getLesson(civId: string, lessonId: string): { civ: Civilization; era: Era; lesson: Lesson } | undefined {
  const civ = getCivilization(civId)
  if (!civ) return undefined
  for (const era of civ.eras) {
    const lesson = era.lessons.find((l) => l.id === lessonId)
    if (lesson) return { civ, era, lesson }
  }
  return undefined
}

/** All lessons in path order, across all civilizations. */
export function allLessons(): { civ: Civilization; era: Era; lesson: Lesson }[] {
  const out: { civ: Civilization; era: Era; lesson: Lesson }[] = []
  for (const civ of CIVILIZATIONS) {
    for (const era of civ.eras) {
      for (const lesson of era.lessons) out.push({ civ, era, lesson })
    }
  }
  return out
}

/** The next lesson after `lessonId` on the same civilization's path, if any. */
export function nextLessonOnPath(civId: string, lessonId: string): Lesson | undefined {
  const civ = getCivilization(civId)
  if (!civ) return undefined
  let seen = false
  for (const era of civ.eras) {
    for (const lesson of era.lessons) {
      if (seen) return lesson
      if (lesson.id === lessonId) seen = true
    }
  }
  return undefined
}

/** Total lesson count for a civilization (for progress bars). */
export function lessonCount(civ: Civilization): number {
  return civ.eras.reduce((n, e) => n + e.lessons.length, 0)
}

/** URL of a civilization's hero art, resolved against the app base. */
export function heroImageUrl(civ: Civilization): string {
  const rel = civ.heroImage ?? `images/civilizations/${civ.id}.webp`
  return `${import.meta.env.BASE_URL}${rel}`
}

/** URL of a civilization's mascot art, resolved against the app base. */
export function mascotImageUrl(civ: Civilization): string {
  return `${import.meta.env.BASE_URL}${civ.mascot.image}`
}

/** Deterministically pick one line from a list, rotating by `seed`. */
export function pickLine(lines: readonly string[], seed: number): string {
  if (lines.length === 0) return ''
  return lines[Math.abs(seed) % lines.length]
}

/** A stable numeric seed from a string (e.g. a lesson id), for line rotation. */
export function seedFromString(value: string): number {
  let seed = 0
  for (const ch of value) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0
  return seed
}
