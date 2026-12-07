import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { PackStore, loadPacksFromDir, validatePackDir } from '../src/packs.ts'
import { testApp } from './helpers.ts'

const repoRoot = resolve(import.meta.dirname, '..', '..')
const packsDir = join(repoRoot, 'packs')

describe('packs', () => {
  test('all six migrated packs load, template is skipped, no load errors', () => {
    const { packs, errors } = loadPacksFromDir(packsDir)
    assert.deepEqual(errors, [])
    assert.deepEqual(
      packs.map((p) => p.id),
      ['byzantium', 'egypt', 'greece', 'han', 'persia', 'rome'],
    )
    const rome = packs.find((p) => p.id === 'rome')
    assert.equal(rome?.packVersion, '1.1.0')
    assert.equal(rome?.mascot.name, 'Augustus')
    assert.equal(rome?.heroImage, 'images/hero.webp')
    assert.equal(rome?.mascot.image, 'images/mascot.webp')
  })

  test('PackStore serves packs by id and reports load errors', () => {
    const store = new PackStore(packsDir)
    assert.equal(store.all().length, 6)
    assert.equal(store.get('egypt')?.mascot.name, 'Cleopatra')
    assert.equal(store.get('nope'), undefined)
    assert.deepEqual(store.loadErrors(), [])
  })

  test('GET /api/packs lists metadata with resolved image URLs', async () => {
    const { app, db } = await testApp()
    const res = await app.inject({ method: 'GET', url: '/api/packs' })
    assert.equal(res.statusCode, 200)
    const body = JSON.parse(res.body)
    assert.equal(body.packs.length, 6)
    const rome = body.packs.find((p: { id: string }) => p.id === 'rome')
    assert.equal(rome.heroImageUrl, '/packs/rome/images/hero.webp')
    assert.equal(rome.mascotImageUrl, '/packs/rome/images/mascot.webp')
    assert.equal(rome.mascotName, 'Augustus')
    assert.equal(rome.lessons, 10)
    assert.deepEqual(body.loadErrors, [])
    db.close()
  })

  test('GET /api/packs/:id returns the full pack with rewritten URLs', async () => {
    const { app, db } = await testApp()
    const res = await app.inject({ method: 'GET', url: '/api/packs/rome' })
    assert.equal(res.statusCode, 200)
    const body = JSON.parse(res.body)
    assert.equal(body.id, 'rome')
    assert.equal(body.eras.length, 5)
    assert.equal(body.heroImageUrl, '/packs/rome/images/hero.webp')
    assert.equal(body.mascot.imageUrl, '/packs/rome/images/mascot.webp')
    assert.equal(body.packVersion, '1.1.0')

    const missing = await app.inject({ method: 'GET', url: '/api/packs/atlantis' })
    assert.equal(missing.statusCode, 404)
    db.close()
  })

  test('GET /api/health reports the pack count', async () => {
    const { app, db } = await testApp()
    const res = await app.inject({ method: 'GET', url: '/api/health' })
    assert.equal(res.statusCode, 200)
    assert.deepEqual(JSON.parse(res.body), { ok: true, service: 'historia', packs: 6 })
    db.close()
  })

  test('validator rejects a broken pack with clear errors', () => {
    const dir = mkdtempSync(join(tmpdir(), 'historia-broken-'))
    mkdirSync(join(dir, 'images'), { recursive: true })
    const broken = {
      id: 'broken',
      name: 'Broken',
      tagline: 't',
      intro: 'i',
      mascot: {
        name: 'Nobody',
        title: 'None',
        image: 'images/missing.webp',
        greeting: 'hi',
        encouragement: ['a', 'b'],
        celebrate: ['c'],
      },
      color: '#a44a24',
      spanLabel: '1 – 2',
      eras: [],
      packVersion: '1.0.0',
      author: 'Test',
      license: 'CC BY-SA 4.0',
      description: 'd',
    }
    writeFileSync(join(dir, 'pack.json'), JSON.stringify(broken))
    const { pack, errors } = validatePackDir(dir)
    assert.equal(pack, null)
    assert.ok(errors.some((e) => e.includes('images/missing.webp')), errors.join('; '))
    assert.ok(errors.some((e) => e.includes('eras')), errors.join('; '))
  })

  test('a pack folder without pack.json fails with a clear error', () => {
    const dir = mkdtempSync(join(tmpdir(), 'historia-empty-'))
    const { pack, errors } = validatePackDir(dir)
    assert.equal(pack, null)
    assert.ok(errors.some((e) => e.includes('missing pack.json')))
  })
})
