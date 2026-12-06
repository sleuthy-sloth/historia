import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { buildApp } from '../src/app.ts'
import { loadConfig } from '../src/config.ts'
import { openDb } from '../src/db.ts'

/** Build a throwaway app: temp database, real packs, no frontend build. */
export async function testApp(): Promise<{
  app: Awaited<ReturnType<typeof buildApp>>
  db: ReturnType<typeof openDb>
  dir: string
}> {
  const dir = mkdtempSync(join(tmpdir(), 'historia-test-'))
  const repoRoot = resolve(import.meta.dirname, '..', '..')
  const config = {
    ...loadConfig(),
    dataDir: dir,
    dbPath: join(dir, 'historia.db'),
    packsDir: join(repoRoot, 'packs'),
    frontendDir: join(dir, 'no-frontend'),
  }
  const db = openDb(config.dbPath)
  const app = await buildApp({ db, config })
  return { app, db, dir }
}

/** Register a user and return the session cookie from the response. */
export async function registerAndLogin(
  app: Awaited<ReturnType<typeof buildApp>>,
  email: string,
): Promise<string> {
  const res = await app.inject({
    method: 'POST',
    url: '/api/auth/register',
    payload: { email, password: 'correct-horse-battery' },
  })
  if (res.statusCode !== 201) throw new Error(`register failed: ${res.statusCode} ${res.body}`)
  return sessionCookie(res)
}

/** Extract the session cookie value from a login/register response. */
export function sessionCookie(res: { headers: Record<string, unknown> }): string {
  const setCookie = res.headers['set-cookie']
  const first = Array.isArray(setCookie) ? setCookie[0] : (setCookie as string)
  return first.split(';')[0]
}

export const sampleProgress = {
  version: 1,
  lessons: [{ lessonId: 'rome-1-1', completedAt: 1764970000000, bestScore: 90, attempts: 2 }],
  concepts: [
    {
      conceptId: 'rome-founded-753',
      lessonId: 'rome-1-1',
      intervalIndex: 2,
      streak: 3,
      nextReviewAt: 1765056400000,
      lastReviewedAt: 1764970000000,
      timesReviewed: 4,
      timesCorrect: 3,
    },
  ],
}
