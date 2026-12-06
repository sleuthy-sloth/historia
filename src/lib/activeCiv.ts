import { useSyncExternalStore } from 'react'

/**
 * The active civilization — the one Home follows.
 *
 * Stored in localStorage as a civilization id (or absent = not chosen yet).
 * Follows the same external-store pattern as settings.ts: a module-level
 * snapshot, listeners, and a useSyncExternalStore hook, so every component
 * re-renders the moment the learner switches civilizations.
 *
 * null means "not chosen yet" — first open shows the picker. An id that no
 * longer matches any loaded pack is treated as null by the pages that read
 * it (they resolve the id through getCivilization and fall back to the
 * picker), so a stale id can never strand the learner on a dead screen.
 * Works in both static and server pack modes — pack ids are the same.
 */

export const ACTIVE_CIV_STORAGE_KEY = 'historia.activeCiv.v1'

function readStorage(): string | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null
    const raw = window.localStorage.getItem(ACTIVE_CIV_STORAGE_KEY)
    if (typeof raw !== 'string' || raw.trim().length === 0) return null
    return raw
  } catch {
    return null
  }
}

/** Load the saved active civilization id (or null) without subscribing. */
export function loadActiveCiv(): string | null {
  return readStorage()
}

// ---------------------------------------------------------------------------
// A tiny external store so every component re-renders when it changes.
// ---------------------------------------------------------------------------

let current: string | null = loadActiveCiv()
const listeners = new Set<() => void>()

function emit() {
  for (const listener of listeners) listener()
}

/** The current active civilization id (module-level snapshot), or null. */
export function getActiveCiv(): string | null {
  return current
}

/**
 * Set the active civilization and persist it. Pass null to go back to
 * "not chosen yet" (the picker). Safe to call in non-browser contexts
 * (tests) — persistence is best-effort.
 */
export function setActiveCiv(id: string | null): string | null {
  current = typeof id === 'string' && id.trim().length > 0 ? id : null
  try {
    if (current === null) {
      window.localStorage.removeItem(ACTIVE_CIV_STORAGE_KEY)
    } else {
      window.localStorage.setItem(ACTIVE_CIV_STORAGE_KEY, current)
    }
  } catch {
    // Storage full or unavailable — the in-memory choice still applies.
  }
  emit()
  return current
}

/** Clear the active civilization (back to the picker). */
export function clearActiveCiv(): void {
  setActiveCiv(null)
}

function subscribeActiveCiv(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** React hook: the live active civilization id, re-rendering on any change. */
export function useActiveCiv(): string | null {
  return useSyncExternalStore(subscribeActiveCiv, getActiveCiv, getActiveCiv)
}

/** Test-only: forget the active civilization (back to null). */
export function __resetActiveCivForTests(): void {
  current = null
}
