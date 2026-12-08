// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import GrowingPath from './GrowingPath'
import { getCivilization } from '../lib/content'
import type { LessonCompletion } from '../lib/db'
import type { Civilization, Era, Lesson } from '../lib/types'

function completionsFor(ids: string[]): Map<string, LessonCompletion> {
  return new Map(
    ids.map((id) => [id, { lessonId: id, completedAt: 1, bestScore: 100, attempts: 1 }]),
  )
}

function renderPath(civ: Civilization, done: string[]): string {
  return renderToStaticMarkup(
    <MemoryRouter>
      <GrowingPath civ={civ} completions={completionsFor(done)} />
    </MemoryRouter>,
  )
}

// A small synthetic civilization with lessons in more than one era —
// the real packs have lessons only in their first era, so only a
// synthetic pack can show a future era actually hiding its lessons.
function makeLesson(id: string, title: string): Lesson {
  return {
    id,
    title,
    summary: 'A test lesson.',
    concepts: [{ id: `${id}-c1`, prompt: 'Q?', answer: 'A' }],
    steps: [{ id: `${id}-s1`, kind: 'reading', title: 'Reading', body: 'Some text.' }],
  }
}

function makeEra(id: string, title: string, startYear: number, endYear: number, lessons: Lesson[]): Era {
  return { id, title, startYear, endYear, summary: 'An era.', lessons }
}

function makeTwoEraCiv(): Civilization {
  return {
    id: 'test',
    name: 'Test',
    tagline: 'A test civilization.',
    intro: 'A longer intro paragraph for the test civilization, definitely over fifty characters long.',
    heroImage: 'images/civilizations/rome.webp',
    mascot: {
      name: 'Test Ruler',
      title: 'Ruler of Tests',
      image: 'images/mascots/augustus.webp',
      greeting: 'Hello.',
      encouragement: ['Well done.', 'Keep going.'],
      celebrate: ['Finished!'],
    },
    color: '#a44a24',
    spanLabel: '1000 BCE – 1000 CE',
    eras: [
      makeEra('test-1', 'First Era', -1000, -1, [makeLesson('test-1-1', 'First Lesson')]),
      makeEra('test-2', 'Second Era', 1, 1000, [makeLesson('test-2-1', 'Second Lesson')]),
    ],
  }
}

describe('GrowingPath', () => {
  it('first open: only the current era is expanded, the rest are ahead', () => {
    const rome = getCivilization('rome')!
    const html = renderPath(rome, [])
    // Current era: card + its lesson nodes.
    expect(html).toContain('Kingdom &amp; Early Republic')
    expect(html).toContain('The Founding of Rome')
    expect(html).toContain('Your journey so far: 753 BCE – 264 BCE')
    expect(html).toContain('0 of 12 lessons complete')
    // Future eras: listed in the ahead strip, with no lesson nodes.
    expect(html).toContain('The centuries ahead')
    expect(html).toContain('Punic Wars &amp; the Mediterranean')
    expect(html).toContain('Each era opens as you finish the one before it.')
  })

  it('hides future eras’ lesson nodes until their era is reached', () => {
    const civ = makeTwoEraCiv()
    const html = renderPath(civ, [])
    expect(html).toContain('First Lesson')
    expect(html).not.toContain('Second Lesson')
    expect(html).toContain('Second Era')
    expect(html).toContain('The centuries ahead')
  })

  it('completing an era reveals the next one and collapses the finished one', () => {
    const civ = makeTwoEraCiv()
    const html = renderPath(civ, ['test-1-1'])
    // The next era grows into view, expanded with its lesson node.
    expect(html).toContain('Second Lesson')
    expect(html).toContain('Your journey so far: 1000 BCE – 1000 CE')
    // The finished era is a collapsed summary row — era title visible,
    // its lesson nodes hidden until expanded.
    expect(html).toContain('First Era')
    expect(html).toContain('1 of 1 lesson complete')
    expect(html).not.toContain('First Lesson')
  })

  it('shows the “being written” note when an empty era becomes current', () => {
    const egypt = getCivilization('egypt')!
    const html = renderPath(egypt, ['egypt-1-1'])
    expect(html).toContain('Old Kingdom')
    expect(html).toContain('Lessons for this era are being written')
    // Later eras are still ahead.
    expect(html).toContain('The centuries ahead')
    expect(html).toContain('New Kingdom')
  })

  it('all complete: every era is a summary row and the path is walked', () => {
    const civ = makeTwoEraCiv()
    const html = renderPath(civ, ['test-1-1', 'test-2-1'])
    expect(html).toContain('You’ve walked the whole path.')
    expect(html).not.toContain('Each era opens as you finish the one before it.')
    expect(html).toContain('2 of 2 lessons complete')
    // Both eras collapsed: no lesson nodes visible.
    expect(html).not.toContain('First Lesson')
    expect(html).not.toContain('Second Lesson')
  })
})
