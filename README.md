# Historia

**Learn history by walking it.** Historia is a free, open-source (MIT) progressive web
app that teaches history the way a language app teaches a language: as a path you walk
down. But instead of moving through a language, you move through a civilization's
actual history — Rome from kingdom to republic to empire, Egypt from the Old Kingdom
through the Middle Kingdom to the New, and so on.

Launch civilizations: **Rome, Egypt, Byzantium, Han China, Persia, Greece.** More are
added as content packs.

## How it works

- **Paths, not quizzes.** Each civilization is a path. Eras are chapters. Lessons are
  nodes on the path. You unlock the next lesson by finishing the one before it.
- **Varied questions.** Every lesson mixes question styles: multiple choice, putting
  events in order on a timeline, picking a region on a map, true/false with a "why",
  matching people to deeds, fill-in-the-blank, and listen-and-identify for pronunciations
  (spoken with on-device speech synthesis — no audio files, no network).
- **Real learning, not trivia.** A lesson doesn't count as done until its key ideas are
  recalled again later. Finishing a lesson seeds its concepts into a spaced-review
  queue: they come back after a day, then a few days, then weeks. Remembering pushes
  them further out; forgetting brings them back tomorrow.
- **Offline-first PWA.** Installable on phone and desktop, works offline once loaded.
  Progress lives in IndexedDB on your device — no account, no server, no ads.

## Run it

```bash
npm install
npm run dev        # development server
npm run build      # tsc + vite build -> dist/
npm run preview    # serve the production build
npm test           # vitest
npm run typecheck  # tsc --noEmit
npm run lint       # oxlint
```

Deploy the contents of `dist/` to any static host. Set `VITE_BASE=/historia/` (or
whatever your sub-path is) when building for a sub-path such as GitHub Pages.

## Project structure

```
src/
  data/civilizations/<id>.json   # one content pack per civilization
  lib/
    types.ts      # content model + Zod schemas (the contract packs must satisfy)
    content.ts    # pack loading + lookups
    engine.ts     # pure answer checking + lesson grading
    review.ts     # spaced-repetition scheduling (SM-2-lite)
    db.ts         # Dexie store: lesson completions + concept review queue
    speech.ts     # on-device speech synthesis for pronunciations
  components/     # Layout, question renderers
  pages/          # Home, CivilizationPath, LessonPlayer, Review, About
```

## Adding a civilization

A new empire is a content job, not a code job:

1. Write `src/data/civilizations/<id>.json` following `src/lib/types.ts` and the
   Rome pack as an example: eras (chronological, `startYear <= endYear`, negative
   years are BCE), lessons (5–7 steps each, at least one reading step and at least
   three question types), and concepts (the ideas that go into spaced review).
2. Register the pack in `src/lib/content.ts` (`rawPacks` array).
3. Run `npm test` — the content tests validate every pack: unique lesson/concept
   ids, chronological eras, every question has a correct answer, ordering questions
   have ≥3 events, and images (if any) come from Wikimedia Commons.

## Content & licensing

- **Code:** MIT License (see `LICENSE`).
- **Lesson text:** written originally for this project. It is not copied from
  Wikipedia or any other source.
- **Images:** served from Wikimedia Commons under Creative Commons licenses
  (mostly CC BY-SA). Each image carries a credit naming its source, and the Commons
  file page states the exact license. Images are lazy-loaded and cached by the
  service worker for offline use.

## Known limitations (v1)

- Map questions are region picks (named regions), not taps on a rendered map.
- Only Rome's first era is fully written; the other civilizations ship with one
  intro lesson each plus full era outlines. Later eras are marked "lessons coming".
- No account or cross-device sync by design — progress stays on the device.
- Pronunciation uses the browser's speech synthesis voices, so quality varies by
  device; if a language voice is missing, the default voice is used.
