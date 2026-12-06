// @vitest-environment node
/**
 * Taught-before-tested: every question must only test what the learner has
 * already read — the reading chunks that come before it in its own lesson,
 * or an earlier lesson on the same path. A learner should never be quizzed
 * on a fact, name, place, or year they have not read yet. "Taught" is
 * accumulated in step order, so an interleaved question is checked against
 * just its preceding chunks, not the whole lesson.
 *
 * The rule is checked against both the bundled packs (src/data) and the
 * self-hosted packs (packs/<id>/pack.json), since the two copies must agree.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { CIVILIZATIONS } from './content'
import { civilizationSchema, type Civilization, type QuestionStep } from './types'
import { DIAGRAM_NODES } from '../components/Diagram'

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')

const STOPWORDS = new Set([
  'the', 'and', 'was', 'were', 'are', 'for', 'with', 'from', 'that', 'this',
  'who', 'what', 'when', 'where', 'which', 'into', 'after', 'before', 'under',
  'over', 'than', 'then', 'they', 'them', 'their', 'have', 'has', 'had',
  'one', 'two', 'its', 'his', 'her', 'not', 'but', 'all', 'bce', 'ce',
])

/** Words that are geography furniture, not proper nouns to check. */
const GENERIC_GEO = new Set([
  'on', 'in', 'the', 'a', 'an', 'of', 'to', 'from', 'and', 'near', 'at', 'by',
  'along', 'river', 'valley', 'highlands', 'mountains', 'coast', 'delta',
  'island', 'strait', 'plain', 'desert', 'sea', 'lake', 'north', 'south',
  'east', 'west', 'central', 'upper', 'lower',
])

const norm = (s: string) => s.toLowerCase()

function contentWords(s: string): string[] {
  return norm(s)
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3 && !STOPWORDS.has(w))
}

/** Proper nouns in a region label, e.g. "Tiber" and "Latium" in "On the Tiber River in Latium". */
function regionProperNouns(region: string): string[] {
  return (region.match(/[A-Za-z]+/g) ?? []).filter(
    (w) => w[0] === w[0].toUpperCase() && !GENERIC_GEO.has(norm(w)),
  )
}

/** A year the learner must know, not just a label: "around 2000 BCE" and "~500" are sequence markers. */
function exactYear(year: string): number | null {
  const y = year.trim()
  if (/^(around|~|c\.)/i.test(y)) return null
  const m = y.match(/(\d{3,4})/)
  return m ? Number(m[1]) : null
}

function checkQuestionStep(step: QuestionStep, taught: string, at: string) {
  const t = norm(taught)
  if (step.kind === 'ordering') {
    for (const event of step.events) {
      const words = contentWords(event.label)
      expect(
        words.some((w) => t.includes(w)),
        `${at} ordering event "${event.label}" is not taught in the reading`,
      ).toBe(true)
      const year = exactYear(event.year)
      if (year !== null) {
        expect(
          t.includes(String(year)),
          `${at} ordering event "${event.label}" uses the year ${year}, which the reading never states`,
        ).toBe(true)
      }
    }
  } else if (step.kind === 'matching') {
    for (const pair of step.pairs) {
      expect(
        t.includes(norm(pair.left)),
        `${at} matching asks about "${pair.left}", which the reading never names`,
      ).toBe(true)
    }
  } else if (step.kind === 'map') {
    for (const noun of regionProperNouns(step.correctRegion)) {
      expect(
        t.includes(norm(noun)),
        `${at} map answer "${step.correctRegion}" names "${noun}", which the reading never states`,
      ).toBe(true)
    }
  } else if (step.kind === 'fill-blank') {
    expect(
      t.includes(norm(step.answer)),
      `${at} fill-in-the-blank answer "${step.answer}" is not in the reading`,
    ).toBe(true)
  } else if (step.kind === 'multiple-choice') {
    const correct = step.options[step.correctIndex]
    const words = contentWords(correct)
    expect(
      words.some((w) => t.includes(w)),
      `${at} multiple-choice answer "${correct}" is not taught in the reading`,
    ).toBe(true)
  } else if (step.kind === 'true-false') {
    const words = contentWords(step.statement)
    expect(
      words.some((w) => t.includes(w)),
      `${at} true/false statement is not grounded in the reading`,
    ).toBe(true)
  } else if (step.kind === 'listen') {
    expect(
      t.includes(norm(step.word)),
      `${at} listen word "${step.word}" is not in the reading`,
    ).toBe(true)
  }
}

function checkCivilization(civ: Civilization, where: string) {
  // "Taught" accumulates in STEP ORDER: a question is checked only against
  // the reading chunks that come before it in its own lesson, plus the
  // readings of earlier lessons on the same path. With interleaved lessons,
  // the whole lesson's reading no longer counts — only what the learner has
  // actually read by the time the question appears.
  let taught = ''
  for (const era of civ.eras) {
    for (const lesson of era.lessons) {
      for (const step of lesson.steps) {
        if (step.kind === 'reading') {
          taught += `\n${step.body}`
        } else if (step.kind === 'diagram') {
          // A diagram teaches too: its title, caption, and labels join
          // the taught text, so later questions may build on what it
          // showed — and never the other way round.
          const labels = DIAGRAM_NODES[step.diagramId]
            .flatMap((n) => [n.label, n.sub ?? '', n.sub2 ?? ''])
            .join('\n')
          taught += `\n${step.title}\n${step.caption}\n${labels}`
        } else {
          checkQuestionStep(step, taught, `${where}/${lesson.id}`)
        }
      }
    }
  }
}

describe('taught before tested', () => {
  it('checks the bundled packs', () => {
    for (const civ of CIVILIZATIONS) {
      checkCivilization(civ, `src/data/${civ.id}`)
    }
  })

  it('checks the self-hosted packs', () => {
    const packsDir = path.join(repoRoot, 'packs')
    expect(existsSync(packsDir)).toBe(true)
    const ids = readdirSync(packsDir).filter((d) => d !== '_template')
    expect(ids.length).toBeGreaterThan(0)
    for (const id of ids) {
      const raw = JSON.parse(readFileSync(path.join(packsDir, id, 'pack.json'), 'utf8'))
      const parsed = civilizationSchema.safeParse(raw)
      expect(parsed.success, `packs/${id}/pack.json fails schema validation`).toBe(true)
      if (parsed.success) checkCivilization(parsed.data, `packs/${id}`)
    }
  })
})
