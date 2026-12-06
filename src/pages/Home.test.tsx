// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import Home from './Home'
import { __resetActiveCivForTests, setActiveCiv } from '../lib/activeCiv'
import { __resetPacksForTests } from '../lib/content'

/** Minimal in-memory localStorage stand-in. */
function makeStorage() {
  const store = new Map<string, string>()
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value)
    },
    removeItem: (key: string) => {
      store.delete(key)
    },
    clear: () => store.clear(),
  }
}

function renderHome(): string {
  return renderToStaticMarkup(
    <MemoryRouter>
      <Home />
    </MemoryRouter>,
  )
}

describe('Home', () => {
  let storage: ReturnType<typeof makeStorage>

  beforeEach(() => {
    storage = makeStorage()
    vi.stubGlobal('window', { localStorage: storage })
    storage.clear()
    __resetActiveCivForTests()
    __resetPacksForTests()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('first open: shows the picker with all six civilizations, no path', () => {
    const html = renderHome()
    expect(html).toContain('Which civilization calls to you?')
    for (const name of ['Rome', 'Egypt', 'Byzantium', 'Han China', 'Persia', 'Greece']) {
      expect(html).toContain(name)
    }
    expect(html).toContain('You can switch civilizations anytime from Home.')
    expect(html).not.toContain('The centuries ahead')
    expect(html).not.toContain('Switch civilization')
  })

  it('picking a civilization shows its path instead of the picker', () => {
    setActiveCiv('rome')
    const html = renderHome()
    expect(html).not.toContain('Which civilization calls to you?')
    expect(html).toContain('Kingdom &amp; Early Republic')
    expect(html).toContain('The Founding of Rome')
    expect(html).toContain('The centuries ahead')
    expect(html).toContain('Switch civilization')
  })

  it('the switcher marks the active civilization and switching changes the path', () => {
    setActiveCiv('rome')
    const romeHtml = renderHome()
    // Exactly one switcher item is active (gold ring + aria-current).
    expect(romeHtml.split('aria-current="true"').length - 1).toBe(1)
    expect(romeHtml.split('ring-gold').length - 1).toBe(1)
    expect(romeHtml).toContain('Kingdom &amp; Early Republic')

    setActiveCiv('egypt')
    const egyptHtml = renderHome()
    expect(egyptHtml.split('aria-current="true"').length - 1).toBe(1)
    expect(egyptHtml).toContain('Early Dynastic Period')
    expect(egyptHtml).not.toContain('Kingdom &amp; Early Republic')
    expect(egyptHtml).not.toContain('The Founding of Rome')
  })

  it('a stale saved id falls back to the picker', () => {
    setActiveCiv('atlantis')
    const html = renderHome()
    expect(html).toContain('Which civilization calls to you?')
    expect(html).not.toContain('The centuries ahead')
  })

  it('the active view links its hero banner to the civilization intro', () => {
    setActiveCiv('rome')
    const html = renderHome()
    expect(html).toContain('href="/civ/rome"')
  })
})
