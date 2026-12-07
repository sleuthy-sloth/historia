# Authoring a civilization pack

A civilization in Historia is a **pack**: one folder with a `pack.json`
and an `images/` folder. If you can write a good lesson, you can make a
civilization — no code needed. Packs are how Historia keeps growing:
new empires arrive as content, not as app releases.

## Start from the template

```sh
cp -r packs/_template packs/your-civilization
```

Then rename the folder to your pack's id (lowercase, hyphens, e.g.
`songhai`, `inca`, `ottomans`) and edit `packs/your-civilization/pack.json`.
The folder name **must** match the `id` inside `pack.json`.

## The pack format

`pack.json` has two parts: the civilization itself, and metadata about
the pack. (The full schema lives in `server/src/packSchema.ts`; it
mirrors the frontend schema in `src/lib/types.ts`.)

```json
{
  "id": "your-civilization",
  "name": "Your Civilization",
  "tagline": "A one-line hook for your civilization.",
  "intro": "Two or three sentences: where and when it lived, and why its story is worth walking through.",
  "heroImage": "images/hero.webp",
  "color": "#a44a24",
  "spanLabel": "1000 BCE – 500 CE",
  "mascot": { "...": "see below" },
  "eras": [ "...": "see below" ],

  "packVersion": "0.1.0",
  "author": "Your Name",
  "license": "CC BY-SA 4.0",
  "description": "One line shown in the pack list."
}
```

- `packVersion` is semver (`1.0.0`). Bump the minor version when you add
  lessons, the patch version for fixes.
- `license` covers your original text and art. `CC BY-SA 4.0` is the
  default — it keeps packs shareable and remixable, like the rest of
  Historia's content.
- `heroImage` is a path **relative to the pack folder**, under `images/`.
  It is optional; without it the app falls back to a plain card.
- `color` is a `#rrggbb` hex accent used on the civilization's cards.

### Mascot

Every civilization has a guide — a famous ruler, drawn cartoony, who
greets the learner and cheers them on. (See the six shipped packs for
examples: Augustus, Cleopatra, Alexander, Justinian, Emperor Wu, Cyrus.)

```json
"mascot": {
  "name": "Your Guide",
  "title": "Ruler of Your Civilization",
  "image": "images/mascot.webp",
  "greeting": "One warm line for the civilization intro screen.",
  "encouragement": ["A short cheer for a correct answer.", "At least two — they rotate."],
  "celebrate": ["A line for finishing a lesson."]
}
```

Keep the lines short and in character. The mascot image should be a
square portrait, ideally WebP.

### Eras, lessons, steps

```json
"eras": [
  {
    "id": "your-civilization-1",
    "title": "The Beginning",
    "startYear": -1000,
    "endYear": -500,
    "summary": "One line about this era.",
    "lessons": [
      {
        "id": "your-civilization-1-1",
        "title": "Your First Lesson",
        "summary": "One line about this lesson.",
        "concepts": [
          { "id": "your-first-fact", "prompt": "A review question?", "answer": "The short answer." }
        ],
        "steps": [ "..." ]
      }
    ]
  }
]
```

- Years are integers: negative is BCE (`-753` = 753 BCE), positive is CE.
- Every `id` (era, lesson, step, concept) must be unique inside the pack.
- A lesson needs at least one concept and at least one step. Concepts
  are the atoms of spaced review: the learner meets them in the lesson
  and is asked to recall them later.

### Step kinds

| Kind | What it is | Required fields |
|---|---|---|
| `reading` | Prose the learner reads | `title`, `body`, optional `image` |
| `diagram` | A hand-built picture of how something worked (one of the built-in diagrams) | `title`, `diagramId`, `caption` |
| `multiple-choice` | Pick one answer | `question`, `options` (≥2), `correctIndex`, `explanation` |
| `true-false` | True or false | `statement`, `answer`, `explanation` |
| `ordering` | Put events in order (given in correct order in the data) | `question`, `events` (≥3, each `label` + `year`), `explanation` |
| `map` | Pick the named region (or, with `tapMap: true`, tap the country on a world map) | `question`, `regions` (≥3), `correctRegion`, `explanation`, optional `mapHint`, optional `tapMap` |
| `matching` | Match pairs | `question`, `pairs` (≥3), `explanation` |
| `fill-blank` | Complete the sentence (`___` marks the blank) | `question`, `answer`, `explanation`, optional `alternatives` |
| `listen` | Hear a name, pick the word | `question`, `word`, `pronunciation`, `lang` (BCP 47, e.g. `el-GR`), `options`, `correctIndex`, `explanation` |

Every step can carry a `conceptId` linking it to a lesson concept, so
getting it right or wrong feeds the review schedule.

Reading steps can carry an `image`: a Wikimedia Commons URL with a
caption and a credit. Prefer public-domain images, and always credit
them — the `credit` field is shown under the picture.

## How to write good lessons

The first lessons of Rome and Greece are the baseline. See [LESSON_STANDARD.md](LESSON_STANDARD.md)
for the full bar and the taught-before-tested rules that the tests enforce.

- **Write it like a story, not a textbook.** Short sentences, vivid
  details, one idea at a time. A reading step should be one or two short
  paragraphs — the app reveals them a beat at a time.
- **Original prose only.** Never copy text from Wikipedia or anywhere
  else. Summarize the history in your own words.
- **Every question teaches.** The `explanation` is the lesson, not the
  question: a learner who gets it wrong should walk away knowing why.
- **Vary the step kinds.** A lesson that is only multiple-choice is a
  quiz; a lesson that mixes reading, ordering, map, and matching is a
  walk through history.
- **Check your dates.** If you are unsure of a date, say so in the
  explanation ("traditionally dated to…") rather than stating it flatly.
- **Keep concepts small.** A concept is one fact ("In what year was
  Rome traditionally founded?" → "753 BCE"), not a paragraph.

## Validate your pack

```sh
node tools/validate-pack.ts packs/your-civilization
```

The validator checks the schema, that the pack id matches the folder,
that every referenced image exists, and that all ids are unique. It
prints every problem it finds and exits non-zero on failure. Run it
before you submit — and run it again after every edit.

## The demo's bundled copies

The GitHub Pages demo has no server, so it loads a bundled copy of every
pack from `src/data/civilizations/<id>.json`. Those copies are generated,
never edited by hand:

```sh
npm run sync-packs    # rewrite every bundled copy from packs/
npm run check-packs   # fail if a copy is out of date (CI runs this)
```

`npm run dev`, `npm run build` and `npm test` sync the copies first, so a
local session never runs on a stale copy, and CI fails a pull request that
changes a pack without its copy. A pack that fails validation is never
copied: the demo keeps its last good copy.

## Test it locally

Point a development server at your packs (or drop the folder into a
running self-hosted instance — it is picked up without a restart) and
play the whole path once: read every step, answer every question, and
check the review queue the next day. If a step feels like a wall of
text, split it.

## Submit your pack

The contribution flow is a GitHub pull request against the Historia
repo, adding your folder under `packs/`:

1. Fork the repo and add `packs/<your-id>/` (pack.json + images).
2. Run the validator and make sure it passes.
3. Open a PR with a short description: what the civilization covers,
   how many eras and lessons, and your sources (links to the articles
   and books you worked from — not copied text, just where you checked
   the facts).
4. A maintainer reviews the history and the writing, and the pack ships
   with the next release.

By submitting, you agree your original text and art are shared under
the license you named in `pack.json` (CC BY-SA 4.0 by default).
