import { useEffect, useSyncExternalStore } from 'react'
import {
  detectServerMode,
  getProgress,
  login as apiLogin,
  logout as apiLogout,
  me as apiMe,
  putProgress,
  register as apiRegister,
  type User,
} from './api'
import { progressDocSchema, serializeProgress, toProgressDoc } from './backup'
import { onProgressChanged, replaceAllProgress } from './db'

/**
 * Account + progress sync for self-hosted instances.
 *
 * Local Dexie is ALWAYS the source of truth: lessons work offline, sync
 * failures never block the lesson flow and never lose local progress.
 * When signed in (server mode only), progress syncs as one whole
 * document, last-write-wins by the server's `updatedAt` timestamp:
 *
 *   - on sign-in: download the server document when it is newer than the
 *     last one this device synced; otherwise upload the local document.
 *   - after local progress changes: upload, debounced ~5s, and once more
 *     when the page is hidden (so a finished lesson is not lost).
 *
 * Sync bookkeeping is stored per user (so a different account signing in
 * on the same device can never mistake the previous user's sync state
 * for its own). In static mode (no server) everything here is inert:
 * the account stays signed out and no request is ever made.
 */

// ---------------------------------------------------------------------------
// Small storage shim (localStorage in the browser, memory in tests)
// ---------------------------------------------------------------------------

const memoryStore = new Map<string, string>()

function storageGet(key: string): string | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage.getItem(key)
    }
  } catch {
    // Storage unavailable — fall through to memory.
  }
  return memoryStore.get(key) ?? null
}

function storageSet(key: string, value: string): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(key, value)
      return
    }
  } catch {
    // Storage unavailable — fall through to memory.
  }
  memoryStore.set(key, value)
}

// ---------------------------------------------------------------------------
// Sync bookkeeping (per user)
// ---------------------------------------------------------------------------

const SYNC_KEY_PREFIX = 'historia.sync.v1.'

function lastServerUpdatedAtKey(userId: string): string {
  return `${SYNC_KEY_PREFIX}${userId}.lastServerUpdatedAt`
}

function lastSyncAtKey(userId: string): string {
  return `${SYNC_KEY_PREFIX}${userId}.lastSyncAt`
}

function readStoredNumber(key: string): number | null {
  const raw = storageGet(key)
  if (raw === null) return null
  const n = Number(raw)
  return Number.isFinite(n) ? n : null
}

// ---------------------------------------------------------------------------
// Auth state (external store)
// ---------------------------------------------------------------------------

export type AuthStatus = 'unknown' | 'signed-in' | 'signed-out'

interface AuthState {
  user: User | null
  status: AuthStatus
}

let authState: AuthState = { user: null, status: 'unknown' }
const authListeners = new Set<() => void>()

function setAuth(next: AuthState): void {
  authState = next
  for (const listener of authListeners) listener()
}

function subscribeAuth(listener: () => void): () => void {
  authListeners.add(listener)
  return () => {
    authListeners.delete(listener)
  }
}

function getAuthSnapshot(): AuthState {
  return authState
}

// ---------------------------------------------------------------------------
// Sync state (external store)
// ---------------------------------------------------------------------------

export type SyncStatus = 'never' | 'idle' | 'syncing' | 'failed'

interface SyncState {
  status: SyncStatus
  lastSyncAt: number | null
}

let syncState: SyncState = { status: 'never', lastSyncAt: null }
const syncListeners = new Set<() => void>()

function setSync(next: SyncState): void {
  syncState = next
  for (const listener of syncListeners) listener()
}

function subscribeSync(listener: () => void): () => void {
  syncListeners.add(listener)
  return () => {
    syncListeners.delete(listener)
  }
}

function getSyncSnapshot(): SyncState {
  return syncState
}

// ---------------------------------------------------------------------------
// Merge logic (pure — unit tested)
// ---------------------------------------------------------------------------

/**
 * Decide what a sign-in sync should do.
 *   - No server document yet → upload the local one.
 *   - This device never synced this account → download the server one.
 *   - Server document newer than the last one synced → download it.
 *   - Otherwise → upload the local one (it may hold newer changes;
 *     uploading an identical document is harmless).
 */
export function decideSyncAction(
  serverUpdatedAt: number | null,
  lastSyncedUpdatedAt: number | null,
): 'download' | 'upload' {
  if (serverUpdatedAt === null) return 'upload'
  if (lastSyncedUpdatedAt === null) return 'download'
  return serverUpdatedAt > lastSyncedUpdatedAt ? 'download' : 'upload'
}

/** Human line for the last-sync time shown in Settings. */
export function formatLastSynced(lastSyncAt: number | null, now: number = Date.now()): string {
  if (lastSyncAt === null) return 'Not synced yet'
  const seconds = Math.max(0, Math.floor((now - lastSyncAt) / 1000))
  if (seconds < 60) return 'Last synced just now'
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `Last synced ${minutes} minute${minutes === 1 ? '' : 's'} ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `Last synced ${hours} hour${hours === 1 ? '' : 's'} ago`
  const days = Math.floor(hours / 24)
  return `Last synced ${days} day${days === 1 ? '' : 's'} ago`
}

// ---------------------------------------------------------------------------
// Lifecycle
// ---------------------------------------------------------------------------

let syncInitStarted = false
let syncTriggersWired = false
let uploadTimer: ReturnType<typeof setTimeout> | null = null

/** Load this user's sync bookkeeping into the visible sync state. */
function restoreSyncState(userId: string): void {
  const lastSyncAt = readStoredNumber(lastSyncAtKey(userId))
  setSync({ status: lastSyncAt === null ? 'never' : 'idle', lastSyncAt })
}

function recordSync(userId: string, serverUpdatedAt: number, now: number = Date.now()): void {
  storageSet(lastServerUpdatedAtKey(userId), String(serverUpdatedAt))
  storageSet(lastSyncAtKey(userId), String(now))
  setSync({ status: 'idle', lastSyncAt: now })
}

/**
 * Start the account/sync engine (idempotent). Checks for a server, then
 * restores the session if one exists. Safe to call in static mode — it
 * simply leaves the account signed out.
 */
export function initSync(): void {
  if (syncInitStarted) return
  syncInitStarted = true
  wireSyncTriggers()
  void detectServerMode().then(async (server) => {
    if (!server) {
      setAuth({ user: null, status: 'signed-out' })
      return
    }
    try {
      const { user } = await apiMe()
      setAuth({ user, status: 'signed-in' })
      restoreSyncState(user.id)
      await syncOnSignIn()
    } catch {
      setAuth({ user: null, status: 'signed-out' })
    }
  })
}

/** Subscribe to local progress changes → debounced upload; flush on page hide. */
function wireSyncTriggers(): void {
  if (syncTriggersWired) return
  syncTriggersWired = true
  onProgressChanged(() => {
    if (authState.status !== 'signed-in') return
    if (uploadTimer) clearTimeout(uploadTimer)
    uploadTimer = setTimeout(() => {
      uploadTimer = null
      void uploadProgress()
    }, 5000)
  })
  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    const flush = () => {
      if (authState.status !== 'signed-in') return
      if (uploadTimer) {
        clearTimeout(uploadTimer)
        uploadTimer = null
      }
      void uploadProgress({ keepalive: true })
    }
    window.addEventListener('pagehide', flush)
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') flush()
    })
  }
}

// ---------------------------------------------------------------------------
// Sync operations
// ---------------------------------------------------------------------------

/** Upload the local progress document to the server. Silent no-op when signed out. */
export async function uploadProgress(options: { keepalive?: boolean } = {}): Promise<void> {
  const user = authState.user
  if (!user) return
  if (!(await detectServerMode())) return
  const doc = toProgressDoc(await serializeProgress())
  try {
    const saved = await putProgress(doc, { keepalive: options.keepalive })
    recordSync(user.id, saved.updatedAt ?? Date.now())
  } catch {
    setSync({ status: 'failed', lastSyncAt: syncState.lastSyncAt })
  }
}

/**
 * The sign-in sync: download the server document when it is newer than
 * the last one this device synced, otherwise upload the local document.
 * Never throws; a failure just marks the sync status as failed.
 */
export async function syncOnSignIn(): Promise<void> {
  const user = authState.user
  if (!user) return
  if (!(await detectServerMode())) return
  setSync({ status: 'syncing', lastSyncAt: syncState.lastSyncAt })
  try {
    const serverDoc = await getProgress()
    const lastSynced = readStoredNumber(lastServerUpdatedAtKey(user.id))
    if (decideSyncAction(serverDoc.updatedAt, lastSynced) === 'download') {
      const parsed = progressDocSchema.parse({
        version: serverDoc.version,
        lessons: serverDoc.lessons,
        concepts: serverDoc.concepts,
      })
      await replaceAllProgress(parsed.lessons, parsed.concepts, { silent: true })
      recordSync(user.id, serverDoc.updatedAt ?? Date.now())
    } else {
      await uploadProgress()
    }
  } catch {
    setSync({ status: 'failed', lastSyncAt: syncState.lastSyncAt })
  }
}

// ---------------------------------------------------------------------------
// Auth operations
// ---------------------------------------------------------------------------

export async function signUp(email: string, password: string): Promise<User> {
  const { user } = await apiRegister(email, password)
  setAuth({ user, status: 'signed-in' })
  restoreSyncState(user.id)
  await syncOnSignIn()
  return user
}

export async function signIn(email: string, password: string): Promise<User> {
  const { user } = await apiLogin(email, password)
  setAuth({ user, status: 'signed-in' })
  restoreSyncState(user.id)
  await syncOnSignIn()
  return user
}

export async function signOut(): Promise<void> {
  try {
    await apiLogout()
  } catch {
    // The session may already be gone — signing out locally is what matters.
  }
  setAuth({ user: null, status: 'signed-out' })
  setSync({ status: 'never', lastSyncAt: null })
}

// ---------------------------------------------------------------------------
// React hook
// ---------------------------------------------------------------------------

export interface AccountState {
  user: User | null
  authStatus: AuthStatus
  syncStatus: SyncStatus
  lastSyncAt: number | null
  signUp: (email: string, password: string) => Promise<User>
  signIn: (email: string, password: string) => Promise<User>
  signOut: () => Promise<void>
  syncNow: () => Promise<void>
}

/** The account + sync state for Settings, re-rendering on any change. */
export function useAccount(): AccountState {
  useEffect(() => {
    initSync()
  }, [])
  const auth = useSyncExternalStore(subscribeAuth, getAuthSnapshot, getAuthSnapshot)
  const sync = useSyncExternalStore(subscribeSync, getSyncSnapshot, getSyncSnapshot)
  return {
    user: auth.user,
    authStatus: auth.status,
    syncStatus: sync.status,
    lastSyncAt: sync.lastSyncAt,
    signUp,
    signIn,
    signOut,
    syncNow: syncOnSignIn,
  }
}

/** Test-only: forget auth/sync state (back to signed out, never synced). */
export function __resetSyncForTests(): void {
  syncInitStarted = false
  syncTriggersWired = false
  if (uploadTimer) {
    clearTimeout(uploadTimer)
    uploadTimer = null
  }
  authState = { user: null, status: 'unknown' }
  syncState = { status: 'never', lastSyncAt: null }
  memoryStore.clear()
}
