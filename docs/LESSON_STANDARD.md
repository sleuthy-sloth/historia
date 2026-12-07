# Lesson standard

The first lesson of Rome and of Greece are the reference for every lesson in a pack:

- `rome-1-1`, "The Founding of Rome" (packs/rome/pack.json)
- `greece-1-1`, "Palaces of Bronze: Minoans and Mycenaeans" (packs/greece/pack.json)

Read both before writing a lesson. A lesson is ready when it meets this standard, passes
`tools/validate-pack.ts`, and passes the taught-before-tested test (`npm test`).

## What a premier lesson does

- Opens on a concrete scene: a place, a person or an object. It does not open with a summary.
- Teaches in two or three short reading beats (one or two sentences to a short paragraph each),
  and tests what was just read before moving on.
- Gives each idea a question that checks it, and an explanation that says why the answer is right.
- Includes one misconception trap: a true/false statement that sounds plausible and is false.
  Greece 1-1 does this with the Mycenaeans as Crete's sailors.
- Uses a tap-the-country question when a place matters, and region buttons only where a
  country is not the point.
- Ends with a stake or a consequence that points forward, so the next lesson has a reason to exist.

## Shape

- 9 or 10 steps in total. The test suite caps a lesson at 10.
- 2 or 3 concepts per lesson. A concept is one fact. At least one question links to each concept
  through `conceptId`.
- 2 or 3 reading steps. Each reads in about a minute.
- 5 to 7 questions, at least three different question kinds (the test requires this).
- Vary the correct answer's position. Do not put it first every time.

## Writing

- Plain sentences, one idea each. Name each person and place the first time they appear.
- Mark tradition as tradition ("the Romans dated the founding to 753 BCE"), and present
  established facts as facts.
- Approximate dates use "around" in ordering events. Exact years must be stated in the reading.
- Original prose only. Never copy from Wikipedia or another source.
- Check every date and place. Fix an error before anything else. Example: the Minoan palaces
  (around 1900 BCE) came about fifteen centuries before Classical Athens, not three thousand years.
- Do not call the Minoans Greeks. Their language is unknown.

## Taught before tested

The learner must have read a fact before being asked about it. `src/lib/taught.test.ts` checks each
question against the reading earlier in its lesson, and earlier lessons on the path:

- Multiple choice: the correct option has at least one word of three or more letters (not a
  stopword) that appears in the earlier reading. A number such as 753 counts as a word.
- True/false: the statement has at least one such word in the earlier reading.
- Ordering: each event label has at least one such word in the earlier reading. An exact year
  ("753 BCE") must appear as digits in the earlier reading. A year starting with "around" or "~"
  is not checked.
- Matching: every left item appears word for word in the earlier reading, in any case.
- Fill in the blank: the answer appears word for word in the earlier reading.
- Map: every capitalised word in the correct answer appears in the earlier reading, except generic
  geography words such as River, Sea, Island and North.
- Listen: the word appears word for word in the earlier reading.
- Diagram titles, captions and labels count as reading.

## Map questions

- Region buttons: write `regions` and `correctRegion` as text.
- Tap the country: set `tapMap: true`. `correctRegion` must be the exact country name as it appears
  in `public/geo/world-countries.geojson`, such as "Greece", "Italy" or "Tunisia". Check the name
  before you use it. If the map data fails to load, the app falls back to the region buttons.

## Before you submit

1. `npx tsx tools/validate-pack.ts packs/<id>` passes.
2. `npm test` passes, including taught-before-tested.
3. Every date and place has been checked against two sources.
4. Images come from Wikimedia Commons and carry a credit.
5. The pack's `packVersion` is bumped (minor for new lessons, patch for fixes).
6. The bundled copy in `src/data/civilizations/<id>.json` matches the pack. Run
   `npm run sync-packs` after a content edit (never edit the copy by hand); CI fails
   the pull request when a copy is stale.
