// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  __resetPacksForTests,
  getCivilization,
  heroImageUrl,
  initPacks,
  mascotImageUrl,
  resolveServerPacks,
  usePacks,
} from './content'
import { resetServerModeCache } from './api'
import rome from '../data/civilizations/rome.json'

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

/** A server-shaped Rome pack: pack-relative image paths + absolute URLs. */
function serverRome(): Record<string, unknown> {
  return {
    ...rome,
    packVersion: '1.0.0',
    author: 'Historia',
    license: 'CC BY-SA 4.0',
    description: 'Walk Rome’s whole story.',
    heroImage: 'images/hero.webp',
    heroImageUrl: '/packs/rome/images/hero.webp',
    mascot: {
      ...rome.mascot,
      image: 'images/mascot.webp',
      imageUrl: '/packs/rome/images/mascot.webp',
    },
  }
}

describe('resolveServerPacks', () => {
  it('keeps valid server packs with their absolute image URLs', () => {
    const resolved = resolveServerPacks([serverRome()])
    expect(resolved).toHaveLength(1)
    expect(resolved[0].id).toBe('rome')
    expect(heroImageUrl(resolved[0])).toBe('/packs/rome/images/hero.webp')
    expect(mascotImageUrl(resolved[0])).toBe('/packs/rome/images/mascot.webp')
    // Server metadata survives validation (stripped keys are fine — the
    // civilization itself is what the app renders).
    expect(resolved[0].name).toBe('Rome')
  })

  it('skips a bad pack instead of failing', () => {
    const bad = { ...serverRome(), mascot: { name: 'Augustus' } }
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const resolved = resolveServerPacks([serverRome(), bad])
    expect(resolved).toHaveLength(1)
    expect(resolved[0].id).toBe('rome')
    expect(warn).toHaveBeenCalled()
    warn.mockRestore()
  })

  it('returns an empty list when nothing is valid', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    expect(resolveServerPacks([{ nope: true }, null, 'x'])).toEqual([])
    warn.mockRestore()
  })
})

describe('initPacks (runtime pack loading)', () => {
  beforeEach(() => {
    __resetPacksForTests()
    resetServerModeCache()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    __resetPacksForTests()
    resetServerModeCache()
  })

  it('uses server packs when a server answers', async () => {
    const pack = serverRome()
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url === '/api/health') return jsonResponse({ ok: true, service: 'historia', packs: 1 })
        if (url === '/api/packs') return jsonResponse({ packs: [{ id: 'rome' }], loadErrors: [] })
        if (url === '/api/packs/rome') return jsonResponse(pack)
        return jsonResponse({}, 404)
      }),
    )
    await initPacks()
    // The runtime list is what matters: getCivilization reads it.
    const civ = getCivilization('rome')
    expect(civ).toBeDefined()
    expect(heroImageUrl(civ!)).toBe('/packs/rome/images/hero.webp')
    expect(mascotImageUrl(civ!)).toBe('/packs/rome/images/mascot.webp')
  })

  it('keeps the bundled packs when no server answers', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('no server here')
      }),
    )
    await initPacks()
    const civ = getCivilization('rome')
    expect(civ).toBeDefined()
    // Bundled art resolves against the app base, not /packs/.
    expect(heroImageUrl(civ!)).toContain('images/civilizations/rome.webp')
    expect(heroImageUrl(civ!)).not.toContain('/packs/')
  })

  it('keeps the bundled packs when the server returns no valid packs', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url === '/api/health') return jsonResponse({ ok: true, service: 'historia', packs: 1 })
        if (url === '/api/packs') return jsonResponse({ packs: [{ id: 'rome' }], loadErrors: [] })
        if (url === '/api/packs/rome') return jsonResponse({ nope: true })
        return jsonResponse({}, 404)
      }),
    )
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    await initPacks()
    const civ = getCivilization('rome')
    expect(civ).toBeDefined()
    expect(heroImageUrl(civ!)).toContain('images/civilizations/rome.webp')
    warn.mockRestore()
  })

  it('exposes the runtime list through usePacks', async () => {
    // usePacks is a hook; here we just verify it is exported and the
    // module's settled state is reachable after init.
    expect(typeof usePacks).toBe('function')
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('no server here')
      }),
    )
    await initPacks()
    expect(getCivilization('greece')?.name).toBe('Greece')
  })
})
