// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  ApiError,
  detectServerMode,
  getPack,
  getProgress,
  listPacks,
  login,
  logout,
  me,
  putProgress,
  register,
  resetServerModeCache,
} from './api'

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

/** A fetch mock that respects AbortSignal (needed for the timeout test). */
function abortableFetch(handler: (url: string, init?: RequestInit) => Promise<Response>) {
  return vi.fn((url: string, init?: RequestInit) => {
    if (init?.signal?.aborted) {
      return Promise.reject(new DOMException('The operation was aborted.', 'AbortError'))
    }
    return new Promise<Response>((resolve, reject) => {
      const onAbort = () => reject(new DOMException('The operation was aborted.', 'AbortError'))
      init?.signal?.addEventListener('abort', onAbort, { once: true })
      void handler(url, init).then(
        (res) => {
          init?.signal?.removeEventListener('abort', onAbort)
          resolve(res)
        },
        (err: unknown) => {
          init?.signal?.removeEventListener('abort', onAbort)
          reject(err as Error)
        },
      )
    })
  })
}

describe('server detection', () => {
  beforeEach(() => {
    resetServerModeCache()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('reports server mode when /api/health answers ok', async () => {
    vi.stubGlobal('fetch', abortableFetch(async () => jsonResponse({ ok: true, service: 'historia', packs: 6 })))
    await expect(detectServerMode()).resolves.toBe(true)
  })

  it('reports static mode when health is not ok', async () => {
    vi.stubGlobal('fetch', abortableFetch(async () => jsonResponse({ ok: false })))
    await expect(detectServerMode()).resolves.toBe(false)
  })

  it('reports static mode when health returns an error status', async () => {
    vi.stubGlobal('fetch', abortableFetch(async () => jsonResponse({ error: 'nope' }, 404)))
    await expect(detectServerMode()).resolves.toBe(false)
  })

  it('reports static mode when the request fails', async () => {
    vi.stubGlobal(
      'fetch',
      abortableFetch(async () => {
        throw new Error('network down')
      }),
    )
    await expect(detectServerMode()).resolves.toBe(false)
  })

  it('reports static mode when the probe times out', async () => {
    vi.stubGlobal(
      'fetch',
      abortableFetch(async () => new Promise<Response>(() => {})),
    )
    await expect(detectServerMode({ timeoutMs: 5 })).resolves.toBe(false)
  })

  it('caches the probe — fetch is called once for repeated checks', async () => {
    const fetchMock = abortableFetch(async () => jsonResponse({ ok: true, service: 'historia', packs: 1 }))
    vi.stubGlobal('fetch', fetchMock)
    await detectServerMode()
    await detectServerMode()
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})

describe('auth endpoints', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('registers with email + password and returns the user', async () => {
    const fetchMock = abortableFetch(async (url, init) => {
      expect(url).toBe('/api/auth/register')
      expect(init?.method).toBe('POST')
      expect(init?.credentials).toBe('same-origin')
      expect(JSON.parse(String(init?.body))).toEqual({ email: 'a@b.c', password: 'secret123' })
      return jsonResponse({ user: { id: 'u1', email: 'a@b.c', createdAt: 1 } }, 201)
    })
    vi.stubGlobal('fetch', fetchMock)
    await expect(register('a@b.c', 'secret123')).resolves.toEqual({
      user: { id: 'u1', email: 'a@b.c', createdAt: 1 },
    })
  })

  it('logs in and fetches the current user', async () => {
    const fetchMock = abortableFetch(async (url) => {
      if (url === '/api/auth/login') return jsonResponse({ user: { id: 'u1', email: 'a@b.c', createdAt: 1 } })
      if (url === '/api/auth/me') return jsonResponse({ user: { id: 'u1', email: 'a@b.c', createdAt: 1 } })
      return jsonResponse({}, 404)
    })
    vi.stubGlobal('fetch', fetchMock)
    await expect(login('a@b.c', 'secret123')).resolves.toEqual({
      user: { id: 'u1', email: 'a@b.c', createdAt: 1 },
    })
    await expect(me()).resolves.toEqual({ user: { id: 'u1', email: 'a@b.c', createdAt: 1 } })
  })

  it('logs out with a POST', async () => {
    const fetchMock = abortableFetch(async (url, init) => {
      expect(url).toBe('/api/auth/logout')
      expect(init?.method).toBe('POST')
      return jsonResponse({ ok: true })
    })
    vi.stubGlobal('fetch', fetchMock)
    await expect(logout()).resolves.toEqual({ ok: true })
  })

  it('surfaces the server error message on failure', async () => {
    vi.stubGlobal(
      'fetch',
      abortableFetch(async () => jsonResponse({ error: { message: 'Email or password is incorrect.' } }, 401)),
    )
    await expect(login('a@b.c', 'wrong')).rejects.toThrow('Email or password is incorrect.')
    try {
      await login('a@b.c', 'wrong')
      expect.unreachable()
    } catch (err) {
      expect(err).toBeInstanceOf(ApiError)
      expect((err as ApiError).status).toBe(401)
    }
  })

  it('falls back to a generic message when the server sends no message', async () => {
    vi.stubGlobal('fetch', abortableFetch(async () => new Response('boom', { status: 500 })))
    await expect(me()).rejects.toThrow('Request failed (500).')
  })

  it('throws a network error as an ApiError with status 0', async () => {
    vi.stubGlobal(
      'fetch',
      abortableFetch(async () => {
        throw new Error('offline')
      }),
    )
    try {
      await me()
      expect.unreachable()
    } catch (err) {
      expect(err).toBeInstanceOf(ApiError)
      expect((err as ApiError).status).toBe(0)
      expect((err as Error).message).toBe('Could not reach the server.')
    }
  })
})

describe('packs endpoints', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('lists packs and fetches one pack by id', async () => {
    const fetchMock = abortableFetch(async (url) => {
      if (url === '/api/packs') {
        return jsonResponse({
          packs: [{ id: 'rome', name: 'Rome', lessons: 4 }],
          loadErrors: [],
        })
      }
      if (url === '/api/packs/rome') return jsonResponse({ id: 'rome', name: 'Rome' })
      return jsonResponse({}, 404)
    })
    vi.stubGlobal('fetch', fetchMock)
    const list = await listPacks()
    expect(list.packs[0].id).toBe('rome')
    await expect(getPack('rome')).resolves.toEqual({ id: 'rome', name: 'Rome' })
  })
})

describe('progress endpoints', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  const doc = { version: 1 as const, lessons: [], concepts: [] }

  it('reads the server document with its updatedAt', async () => {
    vi.stubGlobal(
      'fetch',
      abortableFetch(async () => jsonResponse({ ...doc, updatedAt: 12345 })),
    )
    await expect(getProgress()).resolves.toEqual({ ...doc, updatedAt: 12345 })
  })

  it('treats a missing server document as updatedAt null', async () => {
    vi.stubGlobal('fetch', abortableFetch(async () => jsonResponse({ ...doc, updatedAt: null })))
    await expect(getProgress()).resolves.toEqual({ ...doc, updatedAt: null })
  })

  it('rejects a progress document it cannot read', async () => {
    vi.stubGlobal('fetch', abortableFetch(async () => jsonResponse({ version: 2, lessons: 'nope' })))
    await expect(getProgress()).rejects.toThrow('could not read')
  })

  it('uploads with PUT and returns the saved document', async () => {
    const fetchMock = abortableFetch(async (url, init) => {
      expect(url).toBe('/api/progress')
      expect(init?.method).toBe('PUT')
      expect(JSON.parse(String(init?.body))).toEqual(doc)
      return jsonResponse({ ...doc, updatedAt: 999 })
    })
    vi.stubGlobal('fetch', fetchMock)
    await expect(putProgress(doc)).resolves.toEqual({ ...doc, updatedAt: 999 })
  })
})
