import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { testApp } from './helpers.ts'

/**
 * Rate limiting lives in its own file because node:test runs each file in
 * its own process and the limiter is per-process, per-IP state. Mixing
 * this with the auth tests would spend the shared 10-attempt budget.
 */
describe('auth rate limiting', () => {
  test('more than 10 auth attempts in a minute from one IP gets a 429', async () => {
    const { app, db } = await testApp()
    let lastStatus = 0
    for (let i = 0; i < 11; i += 1) {
      const res = await app.inject({
        method: 'POST',
        url: '/api/auth/login',
        payload: { email: 'ratelimit@example.com', password: 'wrong-password' },
      })
      lastStatus = res.statusCode
      if (i < 10) assert.equal(res.statusCode, 401, `attempt ${i + 1} should be 401`)
    }
    assert.equal(lastStatus, 429)
    db.close()
  })
})
