// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import KeyIdeas, { countKeyIdeas, groupKeyIdeas } from './KeyIdeas'

function renderIdeas(): string {
  return renderToStaticMarkup(
    <MemoryRouter>
      <KeyIdeas />
    </MemoryRouter>,
  )
}

describe('KeyIdeas page (empty state)', () => {
  it('with no completed lessons, explains the collection and links home', () => {
    const html = renderIdeas()
    expect(html).toContain('Key ideas')
    expect(html).toContain('Nothing collected yet.')
    expect(html).toContain('Finish a lesson and its key ideas will gather here')
    expect(html).toContain('href="/"')
    // The collection is not a quiz — no scoring language.
    expect(html).not.toContain('score')
    expect(html).not.toContain('streak')
  })

  it('points to Review as the place for recall checks, keeping the two distinct', () => {
    const html = renderIdeas()
    expect(html).toContain('href="/review"')
    expect(html).toContain('your collection to browse')
  })
})

describe('groupKeyIdeas', () => {
  it('returns nothing when nothing is complete', () => {
    expect(groupKeyIdeas([])).toEqual([])
    expect(countKeyIdeas([])).toBe(0)
  })

  it('collects concepts from completed lessons, grouped by civilization then lesson', () => {
    const groups = groupKeyIdeas(['rome-1-1', 'rome-1-2'])
    expect(groups).toHaveLength(1)
    expect(groups[0].civName).toBe('Rome')
    expect(groups[0].lessons.map((l) => l.lessonTitle)).toEqual([
      'The Founding of Rome',
      'The Republic Is Born',
    ])
    expect(groups[0].lessons[0].cards).toHaveLength(2)
    expect(groups[0].lessons[0].cards[0].concept.prompt).toBe(
      'In what year was Rome traditionally founded?',
    )
    expect(countKeyIdeas(['rome-1-1', 'rome-1-2'])).toBe(4)
  })

  it('keeps civilizations separate, in path order', () => {
    const groups = groupKeyIdeas(['egypt-1-1', 'rome-1-1'])
    expect(groups.map((g) => g.civName)).toEqual(['Rome', 'Egypt'])
    expect(groups[1].lessons[0].lessonTitle).toBe('The Two Lands Become One')
  })

  it('skips lesson ids that no longer resolve', () => {
    expect(groupKeyIdeas(['rome-1-1', 'no-such-lesson'])).toHaveLength(1)
    expect(countKeyIdeas(['no-such-lesson'])).toBe(0)
  })
})
