import { useSyncExternalStore } from 'react'

/**
 * App settings — stored in localStorage, applied app-wide.
 *
 * - textSize: "Large" scales the root font size (everything is rem-based,
 *   so the whole app grows).
 * - reduceMotion: disables the bob / pulse / page-enter animations. Defaults
 *   from the OS prefers-reduced-motion setting.
 * - mascotChatter: when off, mascots still show their portraits but stop
 *   talking (no speech bubbles).
 * - sound: when off, listen steps show the word instead of speaking it.
 * - showStreak: when on, Home shows how many days in a row you have learned something.
 */

export type TextSize = 'comfortable' | 'large'

export interface AppSettings {
  textSize: TextSize
  reduceMotion: boolean
  mascotChatter: boolean
  sound: boolean
  showStreak: boolean
}

export const DEFAULT_SETTINGS: AppSettings = {
  textSize: 'comfortable',
  reduceMotion: false,
  mascotChatter: true,
  sound: true,
  showStreak: false,
}

export const SETTINGS_STORAGE_KEY = 'historia.settings.v1'

function prefersReducedMotion(): boolean {
  try {
    return (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    )
  } catch {
    return false
  }
}

function readStorage(): Partial<AppSettings> {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return {}
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY)
    if (!raw) return {}
    const parsed: unknown = JSON.parse(raw)
    if (typeof parsed !== 'object' || parsed === null) return {}
    return parsed as Partial<AppSettings>
  } catch {
    return {}
  }
}

function sanitize(partial: Partial<AppSettings>): AppSettings {
  return {
    textSize: partial.textSize === 'large' ? 'large' : 'comfortable',
    reduceMotion: typeof partial.reduceMotion === 'boolean' ? partial.reduceMotion : prefersReducedMotion(),
    mascotChatter: typeof partial.mascotChatter === 'boolean' ? partial.mascotChatter : true,
    sound: typeof partial.sound === 'boolean' ? partial.sound : true,
    showStreak: typeof partial.showStreak === 'boolean' ? partial.showStreak : false,
  }
}

/** Load the saved settings (or defaults) without subscribing. */
export function loadSettings(): AppSettings {
  return sanitize(readStorage())
}

// ---------------------------------------------------------------------------
// A tiny external store so every component re-renders when settings change.
// ---------------------------------------------------------------------------

let current = loadSettings()
const listeners = new Set<() => void>()

function emit() {
  for (const listener of listeners) listener()
}

/** The current settings (module-level snapshot). */
export function getSettings(): AppSettings {
  return current
}

/** Merge a patch into the settings, persist it, and apply it app-wide. */
export function updateSettings(patch: Partial<AppSettings>): AppSettings {
  current = sanitize({ ...current, ...patch })
  try {
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(current))
  } catch {
    // Storage full or unavailable — the in-memory settings still apply.
  }
  applySettings(current)
  emit()
  return current
}

function subscribeSettings(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** React hook: the live settings, re-rendering on any change. */
export function useSettings(): AppSettings {
  return useSyncExternalStore(subscribeSettings, getSettings, getSettings)
}

/**
 * Apply settings to the document root: text size scales the base font,
 * reduce motion switches off the animations. Safe to call in non-browser
 * contexts (tests) — it no-ops without a document.
 */
export function applySettings(settings: AppSettings = current): void {
  try {
    if (typeof document === 'undefined') return
    document.documentElement.classList.toggle('text-size-large', settings.textSize === 'large')
    document.documentElement.classList.toggle('reduce-motion', settings.reduceMotion)
  } catch {
    // No document (tests) — nothing to apply.
  }
}
