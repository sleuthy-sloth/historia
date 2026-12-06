import { formatSpan, type Civilization, type Era } from './types'

/**
 * Path growth — which eras of a civilization are visible, and how.
 *
 * The path starts short and grows longer as the centuries pass: only the
 * current era is fully open; eras already walked are slim summary rows;
 * eras still ahead are just names on the horizon, with no lesson nodes.
 *
 * Pure functions over (civilization, completions) — no rendering, no
 * storage — so the rules are unit-testable on their own.
 */

/** Anything that can answer "is this lesson complete?" — a Map or a Set. */
export type CompletionLookup = { has(lessonId: string): boolean }

export interface EraVisibility {
  /** Eras fully walked (every lesson complete). Shown as slim summary rows. */
  completed: Era[]
  /** The era being walked now, or null once the whole path is walked. */
  current: Era | null
  /** Eras still ahead of the current one. Shown as a faint strip, no nodes. */
  future: Era[]
}

function isEraComplete(era: Era, completions: CompletionLookup): boolean {
  // An era with no lessons is never "complete" — it stays ahead until
  // reached, then shows its "being written" note as the current era.
  return era.lessons.length > 0 && era.lessons.every((l) => completions.has(l.id))
}

/**
 * Split a civilization's eras into completed / current / future.
 *
 * The current era is the first era that is not complete — the era
 * containing the first incomplete lesson (an empty era reached in order
 * is current too). Every era before it is complete by construction.
 */
export function visibleEras(civ: Civilization, completions: CompletionLookup): EraVisibility {
  const completed: Era[] = []
  let current: Era | null = null
  const future: Era[] = []

  for (const era of civ.eras) {
    if (current === null && !isEraComplete(era, completions)) {
      current = era
    } else if (current === null) {
      completed.push(era)
    } else {
      future.push(era)
    }
  }

  return { completed, current, future }
}

/**
 * How far the journey has reached, as a span: the civilization's first
 * era start through the current era's end — or the last era's end once
 * the whole path is walked. e.g. "753 BCE – 264 BCE".
 */
export function journeySpan(civ: Civilization, visibility: EraVisibility): string | null {
  if (civ.eras.length === 0) return null
  const endEra = visibility.current ?? civ.eras[civ.eras.length - 1]
  return formatSpan(civ.eras[0].startYear, endEra.endYear)
}

/** Total lesson count and completed count for a civilization. */
export function pathProgress(civ: Civilization, completions: CompletionLookup): { done: number; total: number } {
  let done = 0
  let total = 0
  for (const era of civ.eras) {
    for (const lesson of era.lessons) {
      total += 1
      if (completions.has(lesson.id)) done += 1
    }
  }
  return { done, total }
}
