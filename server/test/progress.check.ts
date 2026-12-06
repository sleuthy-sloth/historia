import { beforeEach, describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { registerAndLogin, sampleProgress, testApp } from './helpers.ts'
import { resetAuthAttempts } from '../src/auth.ts'

describe('progress sync', () => {
  beforeEach(() => resetAuthAttempts())
  test('unauthenticated progress access is rejected', async () => {
    const { app, db } = await testApp()
    const get = await app.inject({ method: 'GET', url: '/api/progress' })
    assert.equal(get.statusCode, 401)
    const put = await app.inject({
      method: 'PUT',
      url: '/api/progress',
      payload: sampleProgress,
    })
    assert.equal(put.statusCode, 401)
    db.close()
  })

  test('GET returns an empty doc before the first save', async () => {
    const { app, db } = await testApp()
    const cookie = await registerAndLogin(app, 'fresh@example.com')
    const res = await app.inject({ method: 'GET', url: '/api/progress', headers: { cookie } })
    assert.equal(res.statusCode, 200)
    assert.deepEqual(JSON.parse(res.body), {
      version: 1,
      lessons: [],
      concepts: [],
      updatedAt: null,
    })
    db.close()
  })

  test('PUT then GET round-trips the document', async () => {
    const { app, db } = await testApp()
    const cookie = await registerAndLogin(app, 'roundtrip@example.com')
    const put = await app.inject({
      method: 'PUT',
      url: '/api/progress',
      payload: sampleProgress,
      headers: { cookie },
    })
    assert.equal(put.statusCode, 200)
    const putBody = JSON.parse(put.body)
    assert.equal(typeof putBody.updatedAt, 'number')

    const get = await app.inject({ method: 'GET', url: '/api/progress', headers: { cookie } })
    assert.equal(get.statusCode, 200)
    const getBody = JSON.parse(get.body)
    assert.deepEqual(getBody.lessons, sampleProgress.lessons)
    assert.deepEqual(getBody.concepts, sampleProgress.concepts)
    assert.equal(getBody.updatedAt, putBody.updatedAt)
    db.close()
  })

  test('user A cannot read user B progress (isolation)', async () => {
    const { app, db } = await testApp()
    const cookieA = await registerAndLogin(app, 'a@example.com')
    await app.inject({
      method: 'PUT',
      url: '/api/progress',
      payload: sampleProgress,
      headers: { cookie: cookieA },
    })
    const cookieB = await registerAndLogin(app, 'b@example.com')
    const getB = await app.inject({ method: 'GET', url: '/api/progress', headers: { cookie: cookieB } })
    assert.equal(getB.statusCode, 200)
    assert.deepEqual(JSON.parse(getB.body).lessons, [])
    db.close()
  })

  test('an invalid progress document is rejected', async () => {
    const { app, db } = await testApp()
    const cookie = await registerAndLogin(app, 'invalid@example.com')
    const badVersion = await app.inject({
      method: 'PUT',
      url: '/api/progress',
      payload: { ...sampleProgress, version: 2 },
      headers: { cookie },
    })
    assert.equal(badVersion.statusCode, 400)
    const badConcept = await app.inject({
      method: 'PUT',
      url: '/api/progress',
      payload: {
        ...sampleProgress,
        concepts: [{ ...sampleProgress.concepts[0], intervalIndex: 99 }],
      },
      headers: { cookie },
    })
    assert.equal(badConcept.statusCode, 400)
    db.close()
  })

  test('a second PUT replaces the first (last-write-wins)', async () => {
    const { app, db } = await testApp()
    const cookie = await registerAndLogin(app, 'lww@example.com')
    await app.inject({
      method: 'PUT',
      url: '/api/progress',
      payload: sampleProgress,
      headers: { cookie },
    })
    const second = { version: 1, lessons: [], concepts: [] }
    const put2 = await app.inject({
      method: 'PUT',
      url: '/api/progress',
      payload: second,
      headers: { cookie },
    })
    assert.equal(put2.statusCode, 200)
    const get = await app.inject({ method: 'GET', url: '/api/progress', headers: { cookie } })
    const body = JSON.parse(get.body)
    assert.deepEqual(body.lessons, [])
    assert.deepEqual(body.concepts, [])
    assert.equal(body.updatedAt, JSON.parse(put2.body).updatedAt)
    db.close()
  })
})
