// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  DEFAULT_SETTINGS,
  SETTINGS_STORAGE_KEY,
  applySettings,
  getSettings,
  loadSettings,
  updateSettings,
} from './settings'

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

describe('settings store', () => {
  let storage: ReturnType<typeof makeStorage>

  beforeEach(() => {
    storage = makeStorage()
    vi.stubGlobal('window', { localStorage: storage, matchMedia: () => ({ matches: false }) })
    vi.stubGlobal('document', { documentElement: { classList: { toggle: vi.fn() } } })
    storage.clear()
    // Reset the module snapshot to defaults between tests.
    updateSettings({ ...DEFAULT_SETTINGS, reduceMotion: false })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('loads defaults when nothing is saved', () => {
    const settings = loadSettings()
    expect(settings.textSize).toBe('comfortable')
    expect(settings.mascotChatter).toBe(true)
    expect(settings.sound).toBe(true)
    expect(settings.showStreak).toBe(false)
    expect(settings.reduceMotion).toBe(false)
  })

  it('defaults reduce motion from the OS preference when nothing is saved', () => {
    storage.clear()
    vi.stubGlobal('window', { localStorage: storage, matchMedia: () => ({ matches: true }) })
    expect(loadSettings().reduceMotion).toBe(true)
    storage.clear()
    vi.stubGlobal('window', { localStorage: storage, matchMedia: () => ({ matches: false }) })
    expect(loadSettings().reduceMotion).toBe(false)
  })

  it('round-trips a saved setting', () => {
    updateSettings({ textSize: 'large' })
    expect(getSettings().textSize).toBe('large')
    expect(storage.getItem(SETTINGS_STORAGE_KEY)).toContain('"large"')
    expect(loadSettings().textSize).toBe('large')
  })

  it('ignores unknown or mistyped saved values', () => {
    storage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify({ textSize: 'huge', sound: 'yes' }))
    const settings = loadSettings()
    expect(settings.textSize).toBe('comfortable')
    expect(settings.sound).toBe(true)
  })

  it('ignores corrupt saved JSON', () => {
    storage.setItem(SETTINGS_STORAGE_KEY, '{not json')
    expect(loadSettings().textSize).toBe('comfortable')
  })

  it('applies text size and reduce motion as root classes', () => {
    const toggle = vi.fn()
    vi.stubGlobal('document', { documentElement: { classList: { toggle } } })
    applySettings({ textSize: 'large', reduceMotion: true, mascotChatter: true, sound: true, showStreak: false })
    expect(toggle).toHaveBeenCalledWith('text-size-large', true)
    expect(toggle).toHaveBeenCalledWith('reduce-motion', true)
    applySettings({ textSize: 'comfortable', reduceMotion: false, mascotChatter: true, sound: true, showStreak: false })
    expect(toggle).toHaveBeenCalledWith('text-size-large', false)
    expect(toggle).toHaveBeenCalledWith('reduce-motion', false)
  })
})
