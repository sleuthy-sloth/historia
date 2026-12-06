import { useEffect, useSyncExternalStore } from 'react'
import { civilizationSchema, type Civilization, type Era, type Lesson } from './types'
import { detectServerMode, getPack, listPacks } from './api'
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
 * Two sources, one list:
 *   - static mode (the GitHub Pages demo): the bundled JSON below.
 *   - server mode (self-hosted): packs come from GET /api/packs, so a
 *     community can add civilizations without touching this code.
 *
 * `CIVILIZATIONS` is the static bundled list (the initial value and the
 * fallback). Components that render packs use `usePacks()`, which
 * subscribes to the runtime list and re-renders when server packs arrive.
 * The lookup helpers below read the current runtime list, so they work
 * with either source.
 *
 * To add a new empire to the demo: add src/data/civilizations/<id>.json
 * and one line in the `rawPacks` array below. No code changes needed.
 * To add one to a self-hosted instance: drop its folder into ./packs.
 */

const rawPacks: unknown[] = [rome, egypt, byzantium, han, persia, greece]

function loadStaticPacks(): Civilization[] {
  return rawPacks.map((raw, i) => {
    const parsed = civilizationSchema.safeParse(raw)
    if (!parsed.success) {
      const issues = parsed.error.issues.map((iss) => `${iss.path.join('.')}: ${iss.message}`)
      throw new Error(`Invalid civilization pack at index ${i}:\n${issues.join('\n')}`)
    }
    return parsed.data
  })
}

export const CIVILIZATIONS: Civilization[] = loadStaticPacks()

// ---------------------------------------------------------------------------
// Runtime pack store
// ---------------------------------------------------------------------------

export type PackMode = 'static' | 'server'

export interface PackState {
  packs: Civilization[]
  mode: PackMode
  /** True while the server probe / pack fetch is still running. */
  loading: boolean
}

let packState: PackState = { packs: CIVILIZATIONS, mode: 'static', loading: false }
const packListeners = new Set<() => void>()
let packsInitPromise: Promise<void> | null = null

function setPackState(next: PackState): void {
  packState = next
  for (const listener of packListeners) listener()
}

function subscribePacks(listener: () => void): () => void {
  packListeners.add(listener)
  return () => {
    packListeners.delete(listener)
  }
}

function getPackStateSnapshot(): PackState {
  return packState
}

/**
 * Validate raw server pack documents. A pack that fails validation is
 * skipped (and logged) so one bad community pack can never break the app.
 */
export function resolveServerPacks(rawPacks: unknown[]): Civilization[] {
  const out: Civilization[] = []
  for (const raw of rawPacks) {
    const parsed = civilizationSchema.safeParse(raw)
    if (!parsed.success) {
      const id = (raw as { id?: unknown } | null)?.id
      const issues = parsed.error.issues.map((iss) => `${iss.path.join('.')}: ${iss.message}`)
      console.warn(
        `Skipping invalid civilization pack ${typeof id === 'string' ? id : '(unknown id)'}:\n${issues.join('\n')}`,
      )
      continue
    }
    out.push(parsed.data)
  }
  return out
}

/**
 * Start runtime pack loading (idempotent, returns a promise that resolves
 * when the pack list is settled). Non-blocking: callers fire and forget.
 * Any failure — no server, fetch error, zero valid packs — leaves the
 * bundled packs in place.
 */
export function initPacks(): Promise<void> {
  if (packsInitPromise) return packsInitPromise
  setPackState({ ...packState, loading: true })
  packsInitPromise = (async () => {
    try {
      const server = await detectServerMode()
      if (!server) {
        setPackState({ packs: packState.packs, mode: 'static', loading: false })
        return
      }
      const { packs: meta } = await listPacks()
      const docs = await Promise.all(
        meta.map((m) =>
          getPack(m.id).catch((err: unknown) => {
            console.warn(`Could not load pack ${m.id} from the server:`, err)
            return null
          }),
        ),
      )
      const resolved = resolveServerPacks(docs.filter((d): d is unknown => d !== null))
      if (resolved.length > 0) {
        setPackState({ packs: resolved, mode: 'server', loading: false })
      } else {
        console.warn('The server returned no valid packs — using the built-in packs.')
        setPackState({ packs: packState.packs, mode: 'static', loading: false })
      }
    } catch (err) {
      console.warn('Could not load packs from the server — using the built-in packs.', err)
      setPackState({ packs: packState.packs, mode: 'static', loading: false })
    }
  })()
  return packsInitPromise
}

/** React hook: the current pack list, re-rendering when server packs arrive. */
export function usePacks(): PackState {
  useEffect(() => {
    void initPacks()
  }, [])
  return useSyncExternalStore(subscribePacks, getPackStateSnapshot, getPackStateSnapshot)
}

/** Test-only: forget runtime pack state (back to the bundled packs). */
export function __resetPacksForTests(): void {
  packsInitPromise = null
  packState = { packs: CIVILIZATIONS, mode: 'static', loading: false }
}

// ---------------------------------------------------------------------------
// Lookups (read the current runtime list, so they work in either mode)
// ---------------------------------------------------------------------------

export function getCivilization(id: string): Civilization | undefined {
  return packState.packs.find((c) => c.id === id)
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
  for (const civ of packState.packs) {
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

/**
 * URL of a civilization's hero art. Server packs carry an absolute URL
 * (e.g. "/packs/rome/images/hero.webp") — used as-is. Bundled packs
 * resolve their relative path against the app base.
 */
export function heroImageUrl(civ: Civilization): string {
  if (civ.heroImageUrl) return civ.heroImageUrl
  const rel = civ.heroImage ?? `images/civilizations/${civ.id}.webp`
  return `${import.meta.env.BASE_URL}${rel}`
}

/** URL of a civilization's mascot art (same server-vs-bundled rule as hero art). */
export function mascotImageUrl(civ: Civilization): string {
  if (civ.mascot.imageUrl) return civ.mascot.imageUrl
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
