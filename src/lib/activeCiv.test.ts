// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  ACTIVE_CIV_STORAGE_KEY,
  __resetActiveCivForTests,
  clearActiveCiv,
  getActiveCiv,
  loadActiveCiv,
  setActiveCiv,
} from './activeCiv'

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

describe('active civilization store', () => {
  let storage: ReturnType<typeof makeStorage>

  beforeEach(() => {
    storage = makeStorage()
    vi.stubGlobal('window', { localStorage: storage })
    storage.clear()
    // Reset the module snapshot between tests.
    __resetActiveCivForTests()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('starts as null (not chosen yet) when nothing is saved', () => {
    expect(loadActiveCiv()).toBe(null)
    expect(getActiveCiv()).toBe(null)
  })

  it('round-trips a chosen civilization', () => {
    setActiveCiv('rome')
    expect(getActiveCiv()).toBe('rome')
    expect(storage.getItem(ACTIVE_CIV_STORAGE_KEY)).toBe('rome')
    expect(loadActiveCiv()).toBe('rome')
  })

  it('switching persists the new choice', () => {
    setActiveCiv('rome')
    setActiveCiv('egypt')
    expect(getActiveCiv()).toBe('egypt')
    expect(storage.getItem(ACTIVE_CIV_STORAGE_KEY)).toBe('egypt')
  })

  it('clearing goes back to null and removes the saved value', () => {
    setActiveCiv('rome')
    clearActiveCiv()
    expect(getActiveCiv()).toBe(null)
    expect(storage.getItem(ACTIVE_CIV_STORAGE_KEY)).toBe(null)
    setActiveCiv('greece')
    setActiveCiv(null)
    expect(getActiveCiv()).toBe(null)
  })

  it('treats a blank id as null', () => {
    setActiveCiv('   ')
    expect(getActiveCiv()).toBe(null)
    expect(storage.getItem(ACTIVE_CIV_STORAGE_KEY)).toBe(null)
  })

  it('treats a blank saved value as null', () => {
    storage.setItem(ACTIVE_CIV_STORAGE_KEY, '   ')
    expect(loadActiveCiv()).toBe(null)
  })
})
