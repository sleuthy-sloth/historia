import { useSyncExternalStore } from 'react'
import type { RegisterSWOptions } from 'virtual:pwa-register'

/**
 * Update prompt — the service worker's "a new version is waiting" signal,
 * surfaced to the UI as a quiet, dismissible banner.
 *
 * Wiring: vite.config.ts uses registerType 'prompt', so the service worker
 * no longer auto-reloads the app. main.tsx calls initUpdatePrompt with the
 * real registerSW from 'virtual:pwa-register'; the onNeedRefresh callback
 * lands here and flips the store, and UpdateBanner reads it.
 *
 * The reload is never forced: it only happens when the user taps Refresh
 * in the banner, which calls the update function returned by registerSW.
 * Dismissal is session-only — dismissing hides the banner until the next
 * visit, and if the update is still pending then, the banner shows again.
 * That is deliberate: a dismissed prompt should stay quiet while the user
 * is mid-lesson, but a never-applied update should not be silently
 * forgotten forever.
 *
 * The registerSW function is injected into initUpdatePrompt (rather than
 * imported here) so tests can pass a mock and drive the onNeedRefresh →
 * banner-state transition without a real service worker.
 */

export type UpdateSWFn = (reloadPage?: boolean) => Promise<void>
export type RegisterSWFn = (options?: RegisterSWOptions) => UpdateSWFn

let updateAvailable = false
let dismissed = false
let updateFn: UpdateSWFn | null = null
const listeners = new Set<() => void>()

function emit(): void {
  for (const listener of listeners) listener()
}

/** Whether the banner should be visible right now. */
export function isUpdateBannerVisible(): boolean {
  return updateAvailable && !dismissed
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** React hook: the banner's visibility, re-rendering when it changes. */
export function useUpdateBannerVisible(): boolean {
  return useSyncExternalStore(subscribe, isUpdateBannerVisible, isUpdateBannerVisible)
}

/**
 * Called when the service worker reports a new version is waiting.
 * `update` is the function returned by registerSW; calling it reloads
 * the page onto the new version.
 */
export function notifyUpdateAvailable(update: UpdateSWFn): void {
  updateFn = update
  updateAvailable = true
  dismissed = false
  emit()
}

/** Hide the banner for this session (see the module comment above). */
export function dismissUpdateBanner(): void {
  dismissed = true
  emit()
}

/**
 * Reload onto the waiting version. Only ever called from the banner's
 * Refresh button — the user's explicit choice, never automatic.
 */
export async function refreshToUpdate(): Promise<void> {
  if (updateFn) await updateFn()
}

/** Wire registerSW so a waiting update surfaces in the banner. */
export function initUpdatePrompt(registerSW: RegisterSWFn): void {
  const updateSW = registerSW({
    onNeedRefresh() {
      // The new version is waiting in the service worker. Show the
      // prompt; the reload itself waits for the user's tap on Refresh.
      notifyUpdateAvailable(() => updateSW())
    },
  })
}

/** Test-only reset: clears the pending update, dismissal, and listeners. */
export function __resetUpdatePromptForTests(): void {
  updateAvailable = false
  dismissed = false
  updateFn = null
  listeners.clear()
}
