import { z } from 'zod'

/**
 * Historia content model.
 *
 * Years are plain integers: negative = BCE, positive = CE.
 *   e.g. -753 = 753 BCE, 330 = 330 CE.
 *
 * A civilization pack is a JSON file under src/data/civilizations/<id>.json:
 *   Civilization -> eras (chronological) -> lessons -> steps.
 * Adding a new empire is a content job: add one JSON file and register it
 * in src/lib/content.ts. No code changes needed.
 */

// ---------------------------------------------------------------------------
// Shared
// ---------------------------------------------------------------------------

export const imageSchema = z.object({
  /** Direct file URL, preferably a Wikimedia Commons upload URL. */
  url: z.string().url(),
  /** Short caption shown under the image. */
  caption: z.string().min(1),
  /** Attribution, e.g. "Wikimedia Commons, public domain". */
  credit: z.string().min(1),
})
export type ContentImage = z.infer<typeof imageSchema>

const conceptIdSchema = z.string().min(1)

// ---------------------------------------------------------------------------
// Steps
// ---------------------------------------------------------------------------

const baseStep = {
  id: z.string().min(1),
  /** Optional link to a lesson concept, for spaced review. */
  conceptId: conceptIdSchema.optional(),
}

export const readingStepSchema = z.object({
  ...baseStep,
  kind: z.literal('reading'),
  title: z.string().min(1),
  /** Original prose written for Historia. Never copied from Wikipedia. */
  body: z.string().min(1),
  image: imageSchema.optional(),
})

export const multipleChoiceStepSchema = z
  .object({
    ...baseStep,
    kind: z.literal('multiple-choice'),
    question: z.string().min(1),
    options: z.array(z.string().min(1)).min(2),
    correctIndex: z.number().int().min(0),
    explanation: z.string().min(1),
  })
  .refine((s) => s.correctIndex < s.options.length, {
    message: 'correctIndex must point at one of the options',
  })

export const orderingStepSchema = z
  .object({
    ...baseStep,
    kind: z.literal('ordering'),
    question: z.string().min(1),
    /** Events in CORRECT chronological order in the data; the player shuffles them. */
    events: z
      .array(
        z.object({
          label: z.string().min(1),
          year: z.string().min(1),
        }),
      )
      .min(3),
    explanation: z.string().min(1),
  })
  .refine((s) => new Set(s.events.map((e) => e.label)).size === s.events.length, {
    message: 'ordering events must have distinct labels',
  })

export const mapStepSchema = z
  .object({
    ...baseStep,
    kind: z.literal('map'),
    question: z.string().min(1),
    /** Named regions the learner picks from (v1: region buttons, no map tiles). */
    regions: z.array(z.string().min(1)).min(3),
    correctRegion: z.string().min(1),
    /** Optional geography hint, e.g. "Think about where the Nile delta meets the sea." */
    mapHint: z.string().optional(),
    /**
     * Ask the learner to tap the country on a world map instead of picking a
     * name. Then correctRegion must be that country's name as the map data
     * spells it, e.g. "Egypt". Without map data, the region buttons are shown.
     */
    tapMap: z.boolean().optional(),
    explanation: z.string().min(1),
  })
  .refine((s) => s.regions.includes(s.correctRegion), {
    message: 'correctRegion must be one of the regions',
  })

export const trueFalseStepSchema = z.object({
  ...baseStep,
  kind: z.literal('true-false'),
  statement: z.string().min(1),
  answer: z.boolean(),
  /** The "why" — this is what makes a true/false question teach. */
  explanation: z.string().min(1),
})

export const matchingStepSchema = z
  .object({
    ...baseStep,
    kind: z.literal('matching'),
    question: z.string().min(1),
    pairs: z
      .array(
        z.object({
          left: z.string().min(1),
          right: z.string().min(1),
        }),
      )
      .min(3),
    explanation: z.string().min(1),
  })
  .refine((s) => new Set(s.pairs.map((p) => p.left)).size === s.pairs.length, {
    message: 'matching lefts must be distinct',
  })
  .refine((s) => new Set(s.pairs.map((p) => p.right)).size === s.pairs.length, {
    message: 'matching rights must be distinct',
  })

export const fillBlankStepSchema = z
  .object({
    ...baseStep,
    kind: z.literal('fill-blank'),
    /** The prompt with "___" marking the blank. */
    question: z.string().min(1),
    answer: z.string().min(1),
    alternatives: z.array(z.string().min(1)).optional(),
    explanation: z.string().min(1),
  })
  .refine((s) => s.question.includes('___'), {
    message: 'fill-blank question must contain ___ for the blank',
  })

export const listenStepSchema = z
  .object({
    ...baseStep,
    kind: z.literal('listen'),
    question: z.string().min(1),
    /** The word to hear, spoken with on-device speech synthesis. */
    word: z.string().min(1),
    /** Phonetic guide shown after answering, e.g. "KY-rus". */
    pronunciation: z.string().min(1),
    /** BCP 47 language tag for speech synthesis, e.g. "el-GR", "zh-CN", "fa-IR". */
    lang: z.string().min(1),
    /** Words to choose from — one of them is `word`. */
    options: z.array(z.string().min(1)).min(2),
    correctIndex: z.number().int().min(0),
    explanation: z.string().min(1),
  })
  .refine((s) => s.correctIndex < s.options.length, {
    message: 'correctIndex must point at one of the options',
  })
  .refine((s) => s.options[s.correctIndex] === s.word, {
    message: 'the correct option must be the word itself',
  })

export const diagramIdSchema = z.enum(['republic-structure', 'double-crown', 'nile-flood-cycle'])
export type DiagramId = z.infer<typeof diagramIdSchema>

/**
 * A diagram step: a hand-built SVG picture of how something worked —
 * the shape of the Republic, the two crowns joined into one, the Nile's
 * yearly flood cycle. A teaching step, not a question: it has no answer
 * state and never reaches grading. Its labels only reuse words the
 * preceding reading already taught (see taught.test.ts).
 */
export const diagramStepSchema = z.object({
  ...baseStep,
  kind: z.literal('diagram'),
  title: z.string().min(1),
  diagramId: diagramIdSchema,
  /** One or two sentences saying what the picture shows. */
  caption: z.string().min(1),
})

export const stepSchema = z.union([
  readingStepSchema,
  diagramStepSchema,
  multipleChoiceStepSchema,
  orderingStepSchema,
  mapStepSchema,
  trueFalseStepSchema,
  matchingStepSchema,
  fillBlankStepSchema,
  listenStepSchema,
])
export type Step = z.infer<typeof stepSchema>
export type ReadingStep = z.infer<typeof readingStepSchema>
export type DiagramStep = z.infer<typeof diagramStepSchema>
export type MultipleChoiceStep = z.infer<typeof multipleChoiceStepSchema>
export type OrderingStep = z.infer<typeof orderingStepSchema>
export type MapStep = z.infer<typeof mapStepSchema>
export type TrueFalseStep = z.infer<typeof trueFalseStepSchema>
export type MatchingStep = z.infer<typeof matchingStepSchema>
export type FillBlankStep = z.infer<typeof fillBlankStepSchema>
export type ListenStep = z.infer<typeof listenStepSchema>

/** A step that asks the learner something (everything except reading and diagram). */
export type QuestionStep = Exclude<Step, ReadingStep | DiagramStep>
export const QUESTION_KINDS = [
  'multiple-choice',
  'ordering',
  'map',
  'true-false',
  'matching',
  'fill-blank',
  'listen',
] as const

// ---------------------------------------------------------------------------
// Concepts (the atoms of spaced review)
// ---------------------------------------------------------------------------

export const conceptSchema = z.object({
  id: z.string().min(1),
  /** The review question shown later, e.g. "In what year was Rome traditionally founded?" */
  prompt: z.string().min(1),
  /** The short answer the learner must recall. */
  answer: z.string().min(1),
})
export type Concept = z.infer<typeof conceptSchema>

// ---------------------------------------------------------------------------
// Mascots — one famous ruler per civilization, the learner's guide.
// ---------------------------------------------------------------------------

export const mascotSchema = z.object({
  /** The ruler's name, e.g. "Augustus". */
  name: z.string().min(1),
  /** Short title, e.g. "First Emperor of Rome". */
  title: z.string().min(1),
  /** Relative path (under public/) to the mascot art, e.g. "images/mascots/augustus.webp". */
  image: z.string().min(1),
  /** Absolute URL the server gives for the mascot art (e.g. "/packs/rome/images/mascot.webp").
      Present only for server-loaded packs; the frontend prefers it over `image`. */
  imageUrl: z.string().optional(),
  /** The greeting shown on the civilization intro screen. */
  greeting: z.string().min(1),
  /** Short lines shown on correct answers, rotated. */
  encouragement: z.array(z.string().min(1)).min(2),
  /** Short lines for lesson completion, rotated. */
  celebrate: z.array(z.string().min(1)).min(1),
})
export type Mascot = z.infer<typeof mascotSchema>

// ---------------------------------------------------------------------------
// Lessons, eras, civilizations
// ---------------------------------------------------------------------------

export const lessonSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  summary: z.string().min(1),
  concepts: z.array(conceptSchema).min(1),
  steps: z.array(stepSchema).min(1),
})
export type Lesson = z.infer<typeof lessonSchema>

export const eraSchema = z
  .object({
    id: z.string().min(1),
    title: z.string().min(1),
    /** Negative = BCE, positive = CE. */
    startYear: z.number().int(),
    endYear: z.number().int(),
    summary: z.string().min(1),
    lessons: z.array(lessonSchema),
  })
  .refine((e) => e.startYear <= e.endYear, {
    message: 'era startYear must be <= endYear',
  })
export type Era = z.infer<typeof eraSchema>

export const civilizationSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  tagline: z.string().min(1),
  intro: z.string().min(1),
  /** Relative path (under public/) to the civilization's hero art, e.g. "images/civilizations/rome.webp". */
  heroImage: z.string().min(1).optional(),
  /** Absolute URL the server gives for the hero art (e.g. "/packs/rome/images/hero.webp").
      Present only for server-loaded packs; the frontend prefers it over `heroImage`. */
  heroImageUrl: z.string().optional(),
  /** The civilization's mascot — a famous ruler who guides the learner. */
  mascot: mascotSchema,
  /** Hex accent color used on the civilization's cards and path, e.g. "#a44a24". */
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'color must be a #rrggbb hex value'),
  /** A short label for the civilization's span, e.g. "753 BCE – 476 CE". */
  spanLabel: z.string().min(1),
  eras: z.array(eraSchema).min(1),
})
export type Civilization = z.infer<typeof civilizationSchema>

/** Format a year integer as a human label: -753 -> "753 BCE", 330 -> "330 CE". */
export function formatYear(year: number): string {
  return year < 0 ? `${-year} BCE` : `${year} CE`
}

export function formatSpan(startYear: number, endYear: number): string {
  return `${formatYear(startYear)} – ${formatYear(endYear)}`
}
