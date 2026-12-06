// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { toProgressDoc, type ProgressSnapshot } from './backup'
import { getAllConceptProgress, getAllLessonCompletions, recordLessonCompletion, resetAllProgress } from './db'
import { resetServerModeCache } from './api'
import {
  __resetSyncForTests,
  decideSyncAction,
  formatLastSynced,
  signIn,
  signOut,
  syncOnSignIn,
  uploadProgress,
} from './sync'

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

const USER = { id: 'u1', email: 'a@b.c', createdAt: 1 }
const EMPTY_DOC = { version: 1 as const, lessons: [], concepts: [] }

describe('decideSyncAction', () => {
  it('uploads when the server has no document yet', () => {
    expect(decideSyncAction(null, null)).toBe('upload')
    expect(decideSyncAction(null, 5000)).toBe('upload')
  })

  it('downloads when this device never synced this account', () => {
    expect(decideSyncAction(1000, null)).toBe('download')
  })

  it('downloads when the server document is newer than the last sync', () => {
    expect(decideSyncAction(2000, 1000)).toBe('download')
  })

  it('uploads when the server document is not newer', () => {
    expect(decideSyncAction(1000, 1000)).toBe('upload')
    expect(decideSyncAction(500, 1000)).toBe('upload')
  })
})

describe('formatLastSynced', () => {
  const now = new Date('2026-12-05T12:00:00Z').getTime()

  it('says "Not synced yet" with no sync', () => {
    expect(formatLastSynced(null, now)).toBe('Not synced yet')
  })

  it('says "just now" within a minute', () => {
    expect(formatLastSynced(now - 30_000, now)).toBe('Last synced just now')
  })

  it('counts minutes, hours, and days', () => {
    expect(formatLastSynced(now - 2 * 60_000, now)).toBe('Last synced 2 minutes ago')
    expect(formatLastSynced(now - 60_000, now)).toBe('Last synced 1 minute ago')
    expect(formatLastSynced(now - 3 * 60 * 60_000, now)).toBe('Last synced 3 hours ago')
    expect(formatLastSynced(now - 26 * 60 * 60_000, now)).toBe('Last synced 1 day ago')
    expect(formatLastSynced(now - 5 * 24 * 60 * 60_000, now)).toBe('Last synced 5 days ago')
  })
})

describe('toProgressDoc', () => {
  it('strips the export timestamp, keeping the sync shape', () => {
    const snapshot: ProgressSnapshot = {
      version: 1,
      lessons: [{ lessonId: 'rome-1-1', completedAt: 1, bestScore: 90, attempts: 1 }],
      concepts: [],
      exportedAt: 12345,
    }
    expect(toProgressDoc(snapshot)).toEqual({
      version: 1,
      lessons: [{ lessonId: 'rome-1-1', completedAt: 1, bestScore: 90, attempts: 1 }],
      concepts: [],
    })
  })
})

describe('sign-in sync (mocked server, real Dexie)', () => {
  let putBodies: unknown[]

  /** Route mocked fetch calls to canned server state. */
  function mockServer(serverDoc: { lessons: unknown[]; concepts: unknown[]; updatedAt: number | null }) {
    putBodies = []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url === '/api/health') return jsonResponse({ ok: true, service: 'historia', packs: 6 })
        if (url === '/api/auth/login') return jsonResponse({ user: USER })
        if (url === '/api/auth/me') return jsonResponse({ user: USER })
        if (url === '/api/progress' && init?.method === 'PUT') {
          putBodies.push(JSON.parse(String(init.body)))
          return jsonResponse({ ...(JSON.parse(String(init.body)) as object), updatedAt: 7777 })
        }
        if (url === '/api/progress') return jsonResponse(serverDoc)
        return jsonResponse({}, 404)
      }),
    )
  }

  beforeEach(async () => {
    __resetSyncForTests()
    resetServerModeCache()
    await resetAllProgress()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    __resetSyncForTests()
    resetServerModeCache()
  })

  it('downloads the newer server document on sign-in, replacing local progress', async () => {
    // Local progress is stale: a lesson completed long ago.
    await recordLessonCompletion('rome-1-1', 50)
    const serverDoc = {
      ...EMPTY_DOC,
      lessons: [{ lessonId: 'rome-1-2', completedAt: 2000, bestScore: 100, attempts: 1 }],
      updatedAt: 2000,
    }
    mockServer(serverDoc)
    await signIn('a@b.c', 'secret123')
    const lessons = await getAllLessonCompletions()
    expect(lessons.map((l) => l.lessonId)).toEqual(['rome-1-2'])
    // Downloading must not upload anything back.
    expect(putBodies).toEqual([])
  })

  it('uploads local progress when the server has no document yet', async () => {
    await recordLessonCompletion('rome-1-1', 80)
    mockServer({ ...EMPTY_DOC, updatedAt: null })
    await signIn('a@b.c', 'secret123')
    expect(putBodies).toHaveLength(1)
    const uploaded = putBodies[0] as { lessons: { lessonId: string }[] }
    expect(uploaded.lessons.map((l) => l.lessonId)).toEqual(['rome-1-1'])
    // Local progress survives the upload.
    expect((await getAllLessonCompletions()).map((l) => l.lessonId)).toEqual(['rome-1-1'])
  })

  it('uploads on the second sync when local progress changed after a download', async () => {
    const serverDoc = {
      ...EMPTY_DOC,
      lessons: [{ lessonId: 'rome-1-2', completedAt: 2000, bestScore: 100, attempts: 1 }],
      updatedAt: 2000,
    }
    mockServer(serverDoc)
    await signIn('a@b.c', 'secret123')
    expect(putBodies).toEqual([])
    // Local change after the download.
    await recordLessonCompletion('rome-1-3', 90)
    await syncOnSignIn()
    expect(putBodies).toHaveLength(1)
    const uploaded = putBodies[0] as { lessons: { lessonId: string }[] }
    expect(uploaded.lessons.map((l) => l.lessonId).sort()).toEqual(['rome-1-2', 'rome-1-3'])
  })

  it('leaves local progress untouched when the server cannot be reached', async () => {
    await recordLessonCompletion('rome-1-1', 80)
    // Health says server, but the progress endpoint fails.
    putBodies = []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url === '/api/health') return jsonResponse({ ok: true, service: 'historia', packs: 6 })
        if (url === '/api/auth/login') return jsonResponse({ user: USER })
        if (url === '/api/progress') return jsonResponse({ error: { message: 'boom' } }, 500)
        return jsonResponse({}, 404)
      }),
    )
    await signIn('a@b.c', 'secret123')
    expect((await getAllLessonCompletions()).map((l) => l.lessonId)).toEqual(['rome-1-1'])
    expect(putBodies).toEqual([])
  })

  it('uploads directly with uploadProgress after sign-in', async () => {
    await recordLessonCompletion('rome-1-1', 70)
    mockServer({ ...EMPTY_DOC, updatedAt: null })
    await signIn('a@b.c', 'secret123')
    expect(putBodies).toHaveLength(1)
    putBodies = []
    await recordLessonCompletion('rome-1-2', 60)
    await uploadProgress()
    expect(putBodies).toHaveLength(1)
    const uploaded = putBodies[0] as { lessons: { lessonId: string }[] }
    expect(uploaded.lessons.map((l) => l.lessonId).sort()).toEqual(['rome-1-1', 'rome-1-2'])
  })

  it('sign-out stops syncing (upload becomes a no-op)', async () => {
    mockServer({ ...EMPTY_DOC, updatedAt: null })
    await signIn('a@b.c', 'secret123')
    expect(putBodies).toHaveLength(1)
    putBodies = []
    await signOut()
    await uploadProgress()
    expect(putBodies).toEqual([])
  })

  it('does not clobber local progress when sync is not signed in', async () => {
    // syncOnSignIn with no user is a no-op, not a crash.
    await recordLessonCompletion('rome-1-1', 80)
    await syncOnSignIn()
    expect((await getAllLessonCompletions()).map((l) => l.lessonId)).toEqual(['rome-1-1'])
    expect(await getAllConceptProgress()).toEqual([])
  })
})
