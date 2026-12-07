// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import Timeline, { eraDestination, eraState, scaleSegments } from './Timeline'
import { getCivilization } from '../lib/content'
import { visibleEras } from '../lib/pathGrowth'

function renderTimeline(civId = 'rome'): string {
  return renderToStaticMarkup(
    <MemoryRouter initialEntries={[`/civ/${civId}/timeline`]}>
      <Routes>
        <Route path="/civ/:civId/timeline" element={<Timeline />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('Timeline page', () => {
  it('first open: lists every era in order with span, lesson count and state', () => {
    const html = renderTimeline()
    expect(html).toContain('Rome through time')
    for (const title of [
      'Kingdom &amp; Early Republic',
      'Punic Wars &amp; the Mediterranean',
      'The Late Republic',
      'The Empire at Its Height',
      'Crisis &amp; Fall',
    ]) {
      expect(html).toContain(title)
    }
    expect(html).toContain('753 BCE – 264 BCE')
    expect(html).toContain('4 lessons')
    expect(html).toContain('Coming soon')
    expect(html).toContain('You are here')
    expect(html).toContain('Ahead')
    expect(html).toContain('Your journey so far: 753 BCE – 264 BCE')
    expect(html).toContain('0 of 10 lessons complete')
  })

  it('current era links to its first unfinished lesson; future eras are not links', () => {
    const html = renderTimeline()
    expect(html).toContain('href="/lesson/rome/rome-1-1"')
    expect(html).toContain('Continue with The Founding of Rome →')
    // Future eras have no lesson hrefs at all.
    expect(html).not.toContain('/lesson/rome/rome-2-1')
    expect(html).not.toContain('/lesson/rome/rome-3-1')
    expect(html).toContain('Opens when you finish the era before it.')
  })

  it('links back to the intro and on to the path', () => {
    const html = renderTimeline()
    expect(html).toContain('href="/civ/rome"')
    expect(html).toContain('href="/civ/rome/path"')
  })

  it('shows the to-scale strip with the full span endpoints', () => {
    const html = renderTimeline()
    expect(html).toContain('Drawn to scale')
    expect(html).toContain('753 BCE')
    expect(html).toContain('476 CE')
  })

  it('unknown civilization: a gentle not-found, not a crash', () => {
    const html = renderTimeline('atlantis')
    expect(html).toContain('doesn’t exist yet')
    expect(html).toContain('href="/"')
  })
})

describe('eraState', () => {
  it('matches visibleEras: completed, current, future', () => {
    const rome = getCivilization('rome')!
    const done = new Set(['rome-1-1', 'rome-1-2', 'rome-1-3', 'rome-1-4'])
    const visibility = visibleEras(rome, done)
    expect(eraState(rome.eras[0], visibility)).toBe('completed')
    expect(eraState(rome.eras[1], visibility)).toBe('current')
    expect(eraState(rome.eras[2], visibility)).toBe('future')
  })
})

describe('eraDestination', () => {
  it('current era goes to its first unfinished lesson', () => {
    const rome = getCivilization('rome')!
    const done = new Set(['rome-1-1'])
    const dest = eraDestination(rome, rome.eras[0], done)
    expect(dest?.to).toBe('/lesson/rome/rome-1-2')
  })

  it('completed era goes back to the path for replay', () => {
    const rome = getCivilization('rome')!
    const done = new Set(['rome-1-1', 'rome-1-2', 'rome-1-3', 'rome-1-4'])
    expect(eraDestination(rome, rome.eras[0], done)?.to).toBe('/civ/rome/path')
  })

  it('future era leads nowhere', () => {
    const rome = getCivilization('rome')!
    expect(eraDestination(rome, rome.eras[2], new Set())).toBe(null)
  })

  it('a current era with no lessons goes to the path', () => {
    const egypt = getCivilization('egypt')!
    const done = new Set(['egypt-1-1'])
    // Old Kingdom is current and empty.
    expect(eraDestination(egypt, egypt.eras[1], done)?.to).toBe('/civ/egypt/path')
  })
})

describe('scaleSegments', () => {
  it('positions eras proportionally across the full span', () => {
    const rome = getCivilization('rome')!
    const segs = scaleSegments(rome)
    expect(segs).toHaveLength(5)
    expect(segs[0].leftPct).toBe(0)
    // First era (489 of 1229 years) is about 40% of the strip.
    expect(segs[0].widthPct).toBeGreaterThan(35)
    expect(segs[0].widthPct).toBeLessThan(45)
    // Segments tile the strip end to end (no gaps in Rome).
    const last = segs[segs.length - 1]
    expect(last.leftPct + last.widthPct).toBeCloseTo(100, 6)
  })

  it('leaves gaps where eras do not touch, and keeps short eras narrow', () => {
    const egypt = getCivilization('egypt')!
    const segs = scaleSegments(egypt)
    expect(segs).toHaveLength(7)
    // New Kingdom ends 1069 BCE; Late Period starts 664 BCE — a gap.
    expect(segs[6].leftPct).toBeGreaterThan(segs[5].leftPct + segs[5].widthPct + 5)
    const han = getCivilization('han')!
    const hanSegs = scaleSegments(han)
    // Xin Interregnum (14 years) is a sliver next to Western Han (211).
    expect(hanSegs[1].widthPct).toBeLessThan(hanSegs[0].widthPct / 5)
    expect(hanSegs[1].widthPct).toBeGreaterThan(0)
  })
})
