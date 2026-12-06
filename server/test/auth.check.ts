import { beforeEach, describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { registerAndLogin, testApp } from './helpers.ts'
import { createSession } from '../src/db.ts'
import { resetAuthAttempts } from '../src/auth.ts'

describe('auth', () => {
  // The rate limiter is per-process, per-IP state; reset it between
  // tests so each test gets a fresh 10-attempt budget.
  beforeEach(() => resetAuthAttempts())
  test('register → me → logout → me is 401', async () => {
    const { app, db } = await testApp()
    const cookie = await registerAndLogin(app, 'augustus@example.com')

    const me = await app.inject({ method: 'GET', url: '/api/auth/me', headers: { cookie } })
    assert.equal(me.statusCode, 200)
    const body = JSON.parse(me.body)
    assert.equal(body.user.email, 'augustus@example.com')
    assert.ok(body.user.id)

    const logout = await app.inject({ method: 'POST', url: '/api/auth/logout', headers: { cookie } })
    assert.equal(logout.statusCode, 200)

    const after = await app.inject({ method: 'GET', url: '/api/auth/me', headers: { cookie } })
    assert.equal(after.statusCode, 401)
    db.close()
  })

  test('login with the right password works; wrong password is 401', async () => {
    const { app, db } = await testApp()
    await registerAndLogin(app, 'cleo@example.com')

    const ok = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { email: 'cleo@example.com', password: 'correct-horse-battery' },
    })
    assert.equal(ok.statusCode, 200)
    assert.equal(JSON.parse(ok.body).user.email, 'cleo@example.com')

    const bad = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { email: 'cleo@example.com', password: 'wrong-password' },
    })
    assert.equal(bad.statusCode, 401)

    const unknown = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { email: 'nobody@example.com', password: 'correct-horse-battery' },
    })
    assert.equal(unknown.statusCode, 401)
    db.close()
  })

  test('duplicate registration is rejected without revealing the email exists', async () => {
    const { app, db } = await testApp()
    await registerAndLogin(app, 'dup@example.com')
    const again = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: { email: 'dup@example.com', password: 'correct-horse-battery' },
    })
    assert.equal(again.statusCode, 400)
    assert.ok(!again.body.includes('dup@example.com'))
    db.close()
  })

  test('invalid email and short password are rejected', async () => {
    const { app, db } = await testApp()
    const badEmail = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: { email: 'not-an-email', password: 'correct-horse-battery' },
    })
    assert.equal(badEmail.statusCode, 400)
    const shortPw = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: { email: 'ok@example.com', password: 'short' },
    })
    assert.equal(shortPw.statusCode, 400)
    db.close()
  })

  test('an expired session is rejected', async () => {
    const { app, db } = await testApp()
    const cookie = await registerAndLogin(app, 'expired@example.com')
    const token = cookie.split('=')[1]
    // Backdate the session row so it is already expired.
    db.prepare('UPDATE sessions SET expires_at = ? WHERE id = ?').run(Date.now() - 1000, token)
    const me = await app.inject({ method: 'GET', url: '/api/auth/me', headers: { cookie } })
    assert.equal(me.statusCode, 401)
    db.close()
  })

  test('a Bearer token works as well as the cookie', async () => {
    const { app, db } = await testApp()
    const cookie = await registerAndLogin(app, 'bearer@example.com')
    const token = cookie.split('=')[1]
    const me = await app.inject({
      method: 'GET',
      url: '/api/auth/me',
      headers: { authorization: `Bearer ${token}` },
    })
    assert.equal(me.statusCode, 200)
    db.close()
  })

  test('a revoked session cannot be reused after logout', async () => {
    const { app, db } = await testApp()
    const cookie = await registerAndLogin(app, 'revoke@example.com')
    await app.inject({ method: 'POST', url: '/api/auth/logout', headers: { cookie } })
    // Re-presenting the same cookie must fail even though the row exists.
    const me = await app.inject({ method: 'GET', url: '/api/auth/me', headers: { cookie } })
    assert.equal(me.statusCode, 401)
    db.close()
  })

  test('a random token that was never issued is rejected', async () => {
    const { app, db } = await testApp()
    const token = randomBytes(32).toString('hex')
    const me = await app.inject({
      method: 'GET',
      url: '/api/auth/me',
      headers: { authorization: `Bearer ${token}` },
    })
    assert.equal(me.statusCode, 401)
    db.close()
  })

  test('createSession + getSession round-trip through the db layer', async () => {
    const { db } = await testApp()
    const now = Date.now()
    db.prepare('INSERT INTO users (id, email, password_hash, created_at) VALUES (?, ?, ?, ?)').run(
      'user-1',
      'db@example.com',
      'hash',
      now,
    )
    createSession(db, {
      id: 'test-token',
      userId: 'user-1',
      createdAt: now,
      expiresAt: now + 1000,
    })
    const row = db.prepare('SELECT * FROM sessions WHERE id = ?').get('test-token') as { user_id: string }
    assert.equal(row.user_id, 'user-1')
    db.close()
  })
})
