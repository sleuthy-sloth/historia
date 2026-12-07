<p align="center">
  <img src="public/images/civilizations/rome.webp" alt="Rome — the Colosseum and the Roman Forum" width="100%">
</p>

<h1 align="center">Historia</h1>

<p align="center"><strong>Learn history by walking it.</strong></p>

<p align="center">
  <a href="https://github.com/sleuthy-sloth/historia/blob/main/LICENSE"><img src="https://img.shields.io/github/license/sleuthy-sloth/historia" alt="License: MIT"></a>
  <a href="https://github.com/sleuthy-sloth/historia/actions/workflows/deploy.yml"><img src="https://github.com/sleuthy-sloth/historia/actions/workflows/deploy.yml/badge.svg" alt="Deploy status"></a>
  <a href="https://github.com/sleuthy-sloth/historia/actions/workflows/ci.yml"><img src="https://github.com/sleuthy-sloth/historia/actions/workflows/ci.yml/badge.svg" alt="CI status"></a>
  <img src="https://img.shields.io/badge/PWA-installable%20%7C%20offline--first-orange" alt="PWA: installable, offline-first">
  <img src="https://img.shields.io/badge/self--hosted-Docker-blueviolet" alt="Self-hosted with Docker">
  <img src="https://img.shields.io/badge/civilizations-6-gold" alt="Six civilizations">
</p>

<p align="center">
  <a href="https://sleuthy-sloth.github.io/historia/"><strong>▶ Try the live demo</strong></a>
  &nbsp;·&nbsp;
  <a href="docs/SELF_HOSTING.md"><strong>Run your own instance</strong></a>
  &nbsp;·&nbsp;
  <a href="docs/PACK_AUTHORING.md"><strong>Write a civilization</strong></a>
</p>

Historia is a free, open-source learning platform that teaches history the way a
language app teaches a language: as a path you walk down. But instead of moving
through a language, you move through a civilization's **actual history** — Rome from
kingdom to republic to empire, Egypt from the Old Kingdom through the Middle Kingdom
to the New, and so on. Each civilization has a famous ruler as your guide, lessons
that read like a story, and questions that check you actually learned something.

**Free forever. No ads, no tracking, no paywall. Your progress is yours — keep it on
your device, or run your own server and sync it yourself.**

## Meet your guides

Every civilization is led by a ruler who lived it. They greet you, set the scene,
cheer your right answers, and celebrate when you finish a lesson.

| | | | | | |
|---|---|---|---|---|---|
| <img src="public/images/mascots/augustus.webp" alt="Augustus" width="120"> | <img src="public/images/mascots/cleopatra.webp" alt="Cleopatra" width="120"> | <img src="public/images/mascots/alexander.webp" alt="Alexander the Great" width="120"> | <img src="public/images/mascots/justinian.webp" alt="Justinian" width="120"> | <img src="public/images/mascots/wu.webp" alt="Emperor Wu" width="120"> | <img src="public/images/mascots/cyrus.webp" alt="Cyrus the Great" width="120"> |
| **Augustus**<br>Rome | **Cleopatra**<br>Egypt | **Alexander**<br>Greece | **Justinian**<br>Byzantium | **Emperor Wu**<br>Han China | **Cyrus**<br>Persia |

## Screenshots

The same app, on desktop and on your phone:

![Historia on desktop](docs/screenshots/home-desktop.png)

| | |
|---|---|
| ![Augustus greets you on the Rome intro](docs/screenshots/mascot.gif) | ![Reading comes one beat at a time](docs/screenshots/reading-beats.gif) |
| Augustus bobs hello on every intro screen | Tap to reveal the story, beat by beat — your guide pops in along the way |

| | | | |
|---|---|---|---|
| ![Home](docs/screenshots/home.png) | ![Rome intro](docs/screenshots/intro.png) | ![Lesson intro](docs/screenshots/lesson.png) | ![Settings](docs/screenshots/settings.png) |
| Home | A guide's greeting | Starting a lesson | Text size, motion, account |

## How it works

- **Paths, not quizzes.** Each civilization is a path. Eras are chapters. Lessons are
  nodes on the path. You unlock the next lesson by finishing the one before it.
- **Stories in bites.** Reading comes one short beat at a time — tap to keep going —
  with your guide popping in along the way. No walls of text.
- **Varied questions.** Every lesson mixes question styles: multiple choice, putting
  events in order on a timeline, picking a region on a map, true/false with a "why",
  matching people to deeds, fill-in-the-blank, and listen-and-identify for
  pronunciations (spoken with on-device speech synthesis — no audio files, no network).
- **Real learning, not trivia.** A lesson doesn't count as done until its key ideas
  are recalled again later. Finishing a lesson seeds its concepts into a spaced-review
  queue: they come back after a day, then a few days, then weeks. Remembering pushes
  them further out; forgetting brings them back tomorrow.
- **Offline-first PWA.** Installable on phone and desktop, works offline once loaded.
- **Self-hosted.** Run your own instance with one command and your progress syncs
  between your devices — through your server, not someone else's. See
  [docs/SELF_HOSTING.md](docs/SELF_HOSTING.md).
- **Modular by design.** A civilization is a content pack: one folder with a
  `pack.json` and its art. Anyone can write one, and the platform keeps growing as
  people contribute. See [docs/PACK_AUTHORING.md](docs/PACK_AUTHORING.md).

## The civilizations

| Civilization | Guide | Span | Lessons |
|---|---|---|---|
| **Rome** | Augustus | 753 BCE – 476 CE | 4 |
| **Egypt** | Cleopatra | 3100 BCE – 332 BCE | 1 |
| **Greece** | Alexander | 3000 BCE – 31 BCE | 1 |
| **Byzantium** | Justinian | 330 CE – 1453 CE | 1 |
| **Han China** | Emperor Wu | 202 BCE – 220 CE | 1 |
| **Persia** | Cyrus the Great | 550 BCE – 651 CE | 1 |

Rome's first era is fully written; the other civilizations ship with one intro lesson
each plus full era outlines. More lessons — and more civilizations — arrive as content
packs.

## Try it

The live demo runs on GitHub Pages — no account, no install, progress stays on your
device:

**https://sleuthy-sloth.github.io/historia/**

## Run your own instance

```bash
docker compose up
# → http://localhost:3000
```

That's the whole platform: the app, accounts, progress sync, and the pack library, on
your server. Data lives in a single SQLite file; packs are plain folders you can add
by dropping them in. Full guide: [docs/SELF_HOSTING.md](docs/SELF_HOSTING.md).

## Develop

```bash
npm install
npm run dev        # development server
npm run build      # tsc + vite build -> dist/
npm run preview    # serve the production build
npm test           # vitest
npm run typecheck  # tsc --noEmit
npm run lint       # oxlint
npm run sync-packs # copy packs/ into the demo's bundled copies
npm run check-packs # fail if those copies are stale (CI runs this first)

cd server && npm install && npm test   # backend (Fastify + SQLite)
```

The demo's bundled copies are generated: `dev`, `build` and `test` run
`npm run sync-packs` first, so they are never stale in a local session, and CI
fails a pull request that changes a pack without its copy.

The self-hosted build uses `VITE_BASE=/`; the GitHub Pages demo builds with
`VITE_BASE=/historia/`.

## Add a civilization

A new empire is a content job, not a code job. Copy `packs/_template/`, write the
pack, and check it:

```bash
npx tsx tools/validate-pack.ts packs/my-civilization
```

The demo has no server, so it loads a copy of each pack from
`src/data/civilizations/`. Those copies are generated — `npm run sync-packs`
writes them from `packs/`, and every command that builds, serves or tests the
app does that first. Never edit a copy by hand.

Then open a pull request — packs are reviewed like code, and CI validates every pack
and checks that each bundled copy still matches its pack before it can merge. The
full authoring guide (format, writing style, images, submission) is in
[docs/PACK_AUTHORING.md](docs/PACK_AUTHORING.md).

## Project structure

```
packs/<id>/            # one content pack per civilization (pack.json + images/)
  pack.json            # eras, lessons, mascot, metadata — Zod-validated
  images/              # hero art + mascot portrait
server/                # self-hosted backend (Fastify + SQLite)
  src/                 # auth, packs API, progress sync, static serving
  test/                # node:test suite
src/
  data/civilizations/  # bundled packs for the static demo (generated from packs/)
  lib/
    types.ts      # content model + Zod schemas (the contract packs must satisfy)
    content.ts    # pack loading (server or bundled) + lookups
    api.ts        # self-hosted API client
    engine.ts     # pure answer checking + lesson grading
    review.ts     # spaced-repetition scheduling (SM-2-lite)
    db.ts         # Dexie store: lesson completions + concept review queue
    speech.ts     # on-device speech synthesis for pronunciations
    reading.ts    # reading beats (short, tap-through story chunks)
    settings.ts   # local settings (text size, motion, chatter, sound)
  components/     # Layout, Mascot, ReadingStep, question renderers
  pages/          # Home, CivilizationIntro, CivilizationPath, LessonPlayer, Review, Settings, About
tools/validate-pack.ts  # pack validator CLI
tools/sync-packs.ts     # regenerate the demo's bundled packs (--check for CI)
```

## Content & licensing

- **Code:** MIT License (see `LICENSE`).
- **Lesson text:** written originally for this project. It is not copied from
  Wikipedia or any other source.
- **Images:** hero and mascot art is original, made for this project. Lesson images
  are served from Wikimedia Commons under Creative Commons licenses (mostly CC BY-SA).
  Each image carries a credit naming its source, and the Commons file page states the
  exact license. Images are lazy-loaded and cached by the service worker for offline use.

## Known limitations

- Map questions are region picks (named regions), not taps on a rendered map.
- Only Rome's first era is fully written; the other civilizations ship with one
  intro lesson each plus full era outlines. Later eras are marked "lessons coming".
- Pronunciation uses the browser's speech synthesis voices, so quality varies by
  device; if a language voice is missing, the default voice is used.
