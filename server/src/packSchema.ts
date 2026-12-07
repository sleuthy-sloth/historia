import { z } from 'zod'

/**
 * Pack schema — the server-side mirror of the frontend content model
 * (src/lib/types.ts: civilizationSchema) plus pack metadata.
 *
 * It is deliberately a copy, not an import: the server must keep working
 * even while the frontend tree is being edited, and the pack format is a
 * public contract that should only change deliberately. If the frontend
 * schema changes, update this file in the same commit and bump the
 * pack-format note in docs/PACK_AUTHORING.md.
 *
 * Years are plain integers: negative = BCE, positive = CE.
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

/** A path to a file inside the pack folder, e.g. "images/hero.webp". */
const packRelativePathSchema = z
  .string()
  .min(1)
  .refine((p) => !p.startsWith('/') && !p.startsWith('http'), {
    message: 'pack image paths must be relative to the pack folder',
  })
  .refine((p) => !p.split('/').includes('..'), {
    message: 'pack image paths must not contain ..',
  })
  .refine((p) => p.startsWith('images/'), {
    message: 'pack images must live under images/ inside the pack folder',
  })

// ---------------------------------------------------------------------------
// Steps
// ---------------------------------------------------------------------------

const baseStep = {
  id: z.string().min(1),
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

export const diagramIdSchema = z.enum(['republic-structure', 'double-crown', 'nile-flood-cycle'])
export type DiagramId = z.infer<typeof diagramIdSchema>

/**
 * A diagram step: a hand-built SVG picture of how something worked —
 * the shape of the Republic, the two crowns joined into one, the Nile's
 * yearly flood cycle. A teaching step, not a question: it has no answer
 * state and never reaches grading. Its labels only reuse words the
 * preceding reading already taught.
 */
export const diagramStepSchema = z.object({
  ...baseStep,
  kind: z.literal('diagram'),
  title: z.string().min(1),
  diagramId: diagramIdSchema,
  /** One or two sentences saying what the picture shows. */
  caption: z.string().min(1),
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
    regions: z.array(z.string().min(1)).min(3),
    correctRegion: z.string().min(1),
    mapHint: z.string().optional(),
    /** Tap the country on a world map; correctRegion is its map-data name, e.g. "Egypt". */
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
    word: z.string().min(1),
    pronunciation: z.string().min(1),
    lang: z.string().min(1),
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

// ---------------------------------------------------------------------------
// Concepts, mascots, lessons, eras
// ---------------------------------------------------------------------------

export const conceptSchema = z.object({
  id: z.string().min(1),
  prompt: z.string().min(1),
  answer: z.string().min(1),
})
export type Concept = z.infer<typeof conceptSchema>

export const mascotSchema = z.object({
  name: z.string().min(1),
  title: z.string().min(1),
  /** Pack-relative path, e.g. "images/mascot.webp". */
  image: packRelativePathSchema,
  greeting: z.string().min(1),
  encouragement: z.array(z.string().min(1)).min(2),
  celebrate: z.array(z.string().min(1)).min(1),
})
export type Mascot = z.infer<typeof mascotSchema>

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
    startYear: z.number().int(),
    endYear: z.number().int(),
    summary: z.string().min(1),
    lessons: z.array(lessonSchema),
  })
  .refine((e) => e.startYear <= e.endYear, {
    message: 'era startYear must be <= endYear',
  })
export type Era = z.infer<typeof eraSchema>

// ---------------------------------------------------------------------------
// The pack itself: a civilization plus contribution metadata
// ---------------------------------------------------------------------------

export const packSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  tagline: z.string().min(1),
  intro: z.string().min(1),
  /** Pack-relative path, e.g. "images/hero.webp". */
  heroImage: packRelativePathSchema.optional(),
  mascot: mascotSchema,
  /** Hex accent color, e.g. "#a44a24". */
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'color must be a #rrggbb hex value'),
  spanLabel: z.string().min(1),
  eras: z.array(eraSchema).min(1),

  /** Pack metadata — who made this pack and under what terms. */
  packVersion: z
    .string()
    .regex(/^\d+\.\d+\.\d+$/, 'packVersion must be semver, e.g. "1.0.0"'),
  /** Human name (or handle) of the pack author. */
  author: z.string().min(1),
  /** License for the pack's original text and art, e.g. "CC BY-SA 4.0". */
  license: z.string().min(1).default('CC BY-SA 4.0'),
  /** One-line description shown in the pack list. */
  description: z.string().min(1),
})
export type Pack = z.infer<typeof packSchema>

/** A pack as served by the API: pack fields plus resolved image URLs. */
export function withPackUrls(pack: Pack): Record<string, unknown> {
  return {
    ...pack,
    heroImageUrl: pack.heroImage ? `/packs/${pack.id}/${pack.heroImage}` : null,
    mascot: {
      ...pack.mascot,
      imageUrl: `/packs/${pack.id}/${pack.mascot.image}`,
    },
  }
}
