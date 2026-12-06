import { useSyncExternalStore } from 'react'
import { progressDocSchema, type ProgressDoc } from './backup'

/**
 * API client for the self-hosted Historia server.
 *
 * The app runs in two modes, detected at RUNTIME (never build time):
 *   - server mode: a Historia server answers GET /api/health, so packs
 *     come from the server and accounts + progress sync are available.
 *   - static mode: no server (e.g. the GitHub Pages demo) — the app uses
 *     its bundled packs and local-only progress, exactly as before.
 *
 * Detection is fast-failing and never blocks the app: a failed or timed
 * out probe simply means static mode. All requests are same-origin with
 * the HttpOnly session cookie the server sets on sign-in.
 */

export class ApiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

export interface User {
  id: string
  email: string
  createdAt: number
}

/** One row of GET /api/packs — metadata only, no lesson content. */
export interface PackMeta {
  id: string
  name: string
  tagline: string
  spanLabel: string
  color: string
  description: string
  author: string
  license: string
  packVersion: string
  /** Number of eras in the pack. */
  eras: number
  /** Total lessons across all eras. */
  lessons: number
  heroImageUrl: string | null
  mascotImageUrl: string
  mascotName: string
}

/** A progress document as stored on the server, plus its server timestamp. */
export interface ServerProgressDoc extends ProgressDoc {
  updatedAt: number | null
}

// ---------------------------------------------------------------------------
// Low-level fetch
// ---------------------------------------------------------------------------

async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const hasBody = init.body !== undefined
  let res: Response
  try {
    res = await fetch(path, {
      ...init,
      credentials: 'same-origin',
      headers: hasBody ? { 'Content-Type': 'application/json' } : undefined,
    })
  } catch {
    throw new ApiError('Could not reach the server.', 0)
  }
  let body: unknown = null
  try {
    body = await res.json()
  } catch {
    // Empty or non-JSON body — only an error if the status says so.
  }
  if (!res.ok) {
    const message = (body as { error?: { message?: string } } | null)?.error?.message
    throw new ApiError(
      typeof message === 'string' && message.length > 0
        ? message
        : `Request failed (${res.status}).`,
      res.status,
    )
  }
  return body as T
}

// ---------------------------------------------------------------------------
// Server detection (runtime, cached, fast-failing)
// ---------------------------------------------------------------------------

const HEALTH_TIMEOUT_MS = 2000

let serverModePromise: Promise<boolean> | null = null

async function probeServer(timeoutMs: number): Promise<boolean> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const res = await fetch('/api/health', {
      signal: controller.signal,
      credentials: 'same-origin',
    })
    if (!res.ok) return false
    const body: unknown = await res.json()
    return (body as { ok?: unknown } | null)?.ok === true
  } catch {
    // Network error, timeout, or bad JSON — no server here.
    return false
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Is a Historia server answering at this origin? Cached after the first
 * probe. Never throws and never blocks long: failure or timeout means
 * static mode.
 */
export function detectServerMode(options: { timeoutMs?: number } = {}): Promise<boolean> {
  if (!serverModePromise) {
    serverModePromise = probeServer(options.timeoutMs ?? HEALTH_TIMEOUT_MS)
  }
  return serverModePromise
}

/** Test-only: forget the cached detection result. */
export function resetServerModeCache(): void {
  serverModePromise = null
}

// ---------------------------------------------------------------------------
// Server mode as React state (for components that branch on it)
// ---------------------------------------------------------------------------

export type ServerMode = 'unknown' | 'server' | 'static'

let serverMode: ServerMode = 'unknown'
const serverModeListeners = new Set<() => void>()
let serverModeDetectionStarted = false

function setServerMode(next: ServerMode): void {
  if (serverMode === next) return
  serverMode = next
  for (const listener of serverModeListeners) listener()
}

function subscribeServerMode(listener: () => void): () => void {
  serverModeListeners.add(listener)
  return () => {
    serverModeListeners.delete(listener)
  }
}

function getServerModeSnapshot(): ServerMode {
  return serverMode
}

/** React hook: 'unknown' until the health probe resolves, then 'server' or 'static'. */
export function useServerMode(): ServerMode {
  if (!serverModeDetectionStarted) {
    serverModeDetectionStarted = true
    void detectServerMode().then((ok) => setServerMode(ok ? 'server' : 'static'))
  }
  return useSyncExternalStore(subscribeServerMode, getServerModeSnapshot, getServerModeSnapshot)
}

// ---------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------

export async function register(email: string, password: string): Promise<{ user: User }> {
  return apiFetch<{ user: User }>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  })
}

export async function login(email: string, password: string): Promise<{ user: User }> {
  return apiFetch<{ user: User }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  })
}

export async function logout(): Promise<{ ok: boolean }> {
  return apiFetch<{ ok: boolean }>('/api/auth/logout', { method: 'POST' })
}

export async function me(): Promise<{ user: User }> {
  return apiFetch<{ user: User }>('/api/auth/me')
}

// ---------------------------------------------------------------------------
// Packs
// ---------------------------------------------------------------------------

export interface PackListResult {
  packs: PackMeta[]
  loadErrors: { dir: string; errors: string[] }[]
}

export async function listPacks(): Promise<PackListResult> {
  return apiFetch<PackListResult>('/api/packs')
}

/** Full pack JSON (validated by the caller — a bad pack must not be fatal). */
export async function getPack(id: string): Promise<unknown> {
  return apiFetch<unknown>(`/api/packs/${encodeURIComponent(id)}`)
}

// ---------------------------------------------------------------------------
// Progress sync
// ---------------------------------------------------------------------------

export async function getProgress(): Promise<ServerProgressDoc> {
  const raw = await apiFetch<unknown>('/api/progress')
  const parsed = progressDocSchema.safeParse(raw)
  if (!parsed.success) {
    throw new ApiError('The server sent progress this app could not read.', 0)
  }
  const updatedAt = (raw as { updatedAt?: unknown } | null)?.updatedAt
  return {
    ...parsed.data,
    updatedAt: typeof updatedAt === 'number' ? updatedAt : null,
  }
}

export async function putProgress(
  doc: ProgressDoc,
  options: { keepalive?: boolean } = {},
): Promise<ServerProgressDoc> {
  const raw = await apiFetch<unknown>('/api/progress', {
    method: 'PUT',
    body: JSON.stringify(doc),
    keepalive: options.keepalive,
  })
  const parsed = progressDocSchema.safeParse(raw)
  if (!parsed.success) {
    throw new ApiError('The server sent progress this app could not read.', 0)
  }
  const updatedAt = (raw as { updatedAt?: unknown } | null)?.updatedAt
  return {
    ...parsed.data,
    updatedAt: typeof updatedAt === 'number' ? updatedAt : null,
  }
}
