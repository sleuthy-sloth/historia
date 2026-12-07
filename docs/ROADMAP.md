# Historia: review and plan for improvement

Repository: sleuthy-sloth/historia (cloned into the project "historia" on this device).
Stack: Vite + React + TypeScript, Dexie (IndexedDB) for local progress, Zod content packs,
optional Fastify + SQLite server for self-hosting. Latest CI on main (ad73aa9) passed.

## Where it stands

Historia is already well designed. The learning model is the strongest part of it:

- Content is data. Each civilization is a pack with eras, lessons and steps, validated by Zod.
  New civilizations need no code.
- Nine step kinds: reading, diagram, multiple choice, true/false with a "why", ordering,
  map, matching, fill-in-the-blank and listen. Steps are varied within each lesson.
- Spaced review (SM-2-lite) seeds from each lesson's concepts. A "taught before tested" guard
  is enforced by a test.
- Local-first. No account, no ads, no tracking, offline PWA, and an optional self-hosted sync.
- Good engineering hygiene: tests next to components, typecheck, lint, pack validation in CI.

The gaps are mostly about depth and reward, not architecture:

1. Content depth is thin. Rome has 8 lessons across 2 eras (ids rome-1-1 to rome-2-4).
   Egypt, Greece, Byzantium, Han and Persia each have one intro lesson. A 3100 BCE civilization
   with one lesson is the most visible gap for a visitor.
2. Docs have drifted. The README says Rome has 4 lessons, and its "Known limitations" says only
   Rome's first era is written. Era 2 was added in commit 45cd039.
3. Mistakes are computed but not used. gradeLesson returns wrongStepIds, but the results screen
   only counts them. There is no "redo what I missed" flow.
4. Review is self-graded only ("I remembered" / "I forgot") and has no filter, no reverse
   direction and no link back from the lesson.
5. No cross-civilization view. Every timeline is single-civilization, although the data for a
   shared year scale already exists (Timeline.tsx has scaleSegments).
6. Map questions pick from named regions. The README lists this as a known limitation.
7. Nothing rewards the learner beyond the growing path. This is deliberate: GrowingPath.tsx says
   "no streaks, XP, levels, hearts, or scores", and KeyIdeas.test.tsx asserts the word "streak"
   does not appear. Any engagement feature has to respect that decision, so it needs your call (see below).
8. Bundled copies could drift from the packs. Closed: tools/sync-packs.ts generates
   src/data/civilizations/*.json from packs/, npm run check-packs fails CI when a copy is
   stale, and dev/build/test sync the copies first.

## Principles for every change

- Keep it local-first and tracker-free. No accounts, leaderboards or analytics.
- Keep the pedagogy: explanations teach, and recall is spaced. Reward recall, not repetition.
- Prefer derived features over new storage. The Dexie schema is at version 1, and the lessons
  table already has bestScore, attempts and completedAt, so many features need no migration.
- New content follows docs/PACK_AUTHORING.md and must pass tools/validate-pack.ts.
- No new dependency without asking. Anything that needs one is marked below.

## Phase 0: housekeeping (small, do first)

- Update the README: Rome lesson count, the "first era only" limitation and the civilization
  table. Files: README.md. Verify: a read-through against packs/rome/pack.json.
- Add a CI step that fails when src/data/civilizations/<id>.json differs from packs/<id>/pack.json,
  or generate the mirror with a script instead of copying by hand.
  Done: tools/sync-packs.ts is the only writer of those copies (validated by both the server
  schema and the app's), npm run check-packs runs first in CI, and npm's predev/prebuild/pretest
  hooks keep a local session from ever building on a stale copy. An unregistered pack (no import
  in src/lib/content.ts) and a copy with no pack behind it are reported too.

## Phase 1: reward the learner (small to medium, no new storage)

1. Redo what you missed. After a lesson with wrong answers, offer "Redo the N you missed", which
   replays only the wrongStepIds questions and grades them separately. Files: LessonPlayer.tsx,
   engine.ts (pure helper for the subset). Verify: unit tests in engine.test.ts. Effort: M.
2. Badges shelf, derived from the lessons table. Examples: "Perfect lesson" (bestScore 100),
   "Era complete" (every lesson in an era completed), "Civilization complete". Show them on Home
   or in Settings. Files: a new src/lib/badges.ts (pure, tested), plus a small component. Verify:
   badges.test.ts with fixed completion data. Effort: M.
3. Daily timeline challenge. Each day, the same four events from the content are shuffled with
   seededShuffle (seeded by the date), and the learner orders them. No server needed. A result can
   be shared as plain text ("Daily timeline 3/4") through the Web Share API, with no tracking.
   Files: a new page, a route in App.tsx, a tiny helper. Verify: the seed is stable for a date, and
   the challenge is deterministic in tests. Effort: M.
4. Share a lesson result as text via the Web Share API, with a fallback to copy. Effort: S.
5. Optional sound on correct and wrong answers, using Web Audio tones with no audio files. It fits
   the existing sound setting in settings.ts. Effort: S.

## Phase 2: make review useful (medium)

1. Reverse prompts. Sometimes show the answer and ask for the prompt, to test recall in both
   directions. Files: Review.tsx, review.ts (a pure choice of direction, tested). Effort: M.
2. Filter review by civilization, and show the upcoming schedule ("12 due this week"). Files:
   Review.tsx, db.ts (existing queries). Effort: S.
3. Search and filter Key ideas by civilization and era. Files: KeyIdeas.tsx. Effort: S.
4. "Review these ideas" button on the lesson-complete screen, linking to the lesson's concept
   ids. Files: LessonPlayer.tsx, Review.tsx. Effort: S.

## Phase 3: connect the civilizations (medium)

1. World timeline. One page showing all six civilizations on a shared year scale, from 3100 BCE to
   1453 CE, with the learner's position in each. It reuses scaleSegments and the era data, so it
   shows Han and Rome overlapping, Greece and Persia overlapping, and so on. Files: a new page
   (for example src/pages/WorldTimeline.tsx), a route in App.tsx, a link from Home. Verify: a
   Timeline.test.tsx-style test for the scale math. Effort: M.
2. "Same period elsewhere." On each lesson, show the other civilizations active in the same years,
   taken from the era startYear and endYear values. It is derived, so no content changes are
   needed. Effort: S to M.

## Phase 4: content depth (large, runs in parallel with the other phases)

This is the single biggest lever for usefulness. Each civilization should get at least its first
era fully written: four lessons, roughly 20 to 27 steps each, with a concept list per lesson.

Suggested order: Greece (the most recognisable names), then Egypt, Persia, Han, Byzantium.
Each pack takes a full writing pass, and every lesson must be checked for accuracy by someone who
knows the period. Dates stated as traditional should say so, as PACK_AUTHORING.md asks.

Verify: tools/validate-pack.ts passes, the taught-before-tested test passes, and a player walks
the whole path in the preview.

Decision for you: should I draft these lessons (following PACK_AUTHORING.md and marked as drafts
for review), or will you write them?

## Phase 5: interaction and fun (larger, needs decisions)

1. Real map questions. Replace region buttons with a tappable map. This needs either hand-drawn
   SVG regions (no new dependency) or simplified geodata, which is a new dependency and needs your
   approval. Effort: L.
2. Mascot collection. Unlock each ruler's portrait card when their civilization's first era is
   complete. The images already exist under public/images/mascots. Pairs with the badges in
   Phase 1. Effort: M.

## Decisions needed from you

1. Streaks. The current code and tests say no streaks. Options: keep that (the recommended default),
   or add an opt-in "days reviewed in a row" counter that is off by default and counts reviews,
   not lesson spam. Either way it changes README wording, so I want your call.
2. Map. Hand-drawn SVG (no dependency) or simplified geodata (new dependency)?
3. Content. Should I draft lessons for other civilizations for your review, or will you write them?
4. Order. Recommended: Phase 0, then Phase 1 items 1 and 2, then Phase 3 item 1, with Phase 4
   running alongside.

## Ideas considered and not recommended

- Accounts, leaderboards or analytics. They contradict the "no tracking" promise.
- Hearts or energy limits. They punish the learner and conflict with the spaced-review model.
- AI-generated lesson text. It conflicts with the "original prose, checked facts" rule. It could
  help pack authors draft, but a human should check it.

## How each change is checked

- Unit tests next to the code, as the repo already does (vitest). Run npm test, npm run typecheck
  and npm run lint, and CI runs them on each pull request.
- Content changes: npx tsx tools/validate-pack.ts packs/<id>, which CI already runs.
- UI changes: test them in the in-app preview (Run), which is how this repo's web app is
  previewed on the device.
- Nothing has been run locally yet. This plan is based on reading the code and on CI results for
  main, which passed.

## Risks

- Content accuracy. History lessons need expert review, and a mistake in a lesson is harder to
  notice than a broken test.
- Mirror drift between packs/ and src/data (see Phase 0). Now generated and gated in CI, so the
  remaining risk is a change made straight to a bundled copy: the next sync overwrites it.
- Scope. Phases 1 to 3 are each independently shippable, so each can be a separate pull request.
