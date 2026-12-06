import { join, resolve } from 'node:path'

/**
 * Server configuration, from environment variables with safe local defaults.
 * Nothing here is a secret: the only credential-shaped value is the
 * session cookie secret, and sessions are random tokens in SQLite, so
 * there is no signing key to configure.
 *
 *   HISTORIA_PORT          Port to listen on (default 3000)
 *   HISTORIA_HOST          Bind address (default 0.0.0.0)
 *   HISTORIA_DATA_DIR      Where historia.db lives (default <repo>/data)
 *   HISTORIA_PACKS_DIR     Where civilization packs live (default <repo>/packs)
 *   HISTORIA_FRONTEND_DIR  Built frontend to serve (default <repo>/dist)
 *   HISTORIA_SESSION_DAYS  Session lifetime in days (default 30)
 *   HISTORIA_COOKIE_SECURE Set to "1" when serving over HTTPS (default "0")
 *   HISTORIA_BCRYPT_ROUNDS Password hashing cost (default 12)
 */

const repoRoot = resolve(import.meta.dirname, '..', '..')

function envInt(name: string, fallback: number): number {
  const raw = process.env[name]
  if (raw === undefined) return fallback
  const parsed = Number.parseInt(raw, 10)
  return Number.isFinite(parsed) ? parsed : fallback
}

export interface Config {
  port: number
  host: string
  dataDir: string
  dbPath: string
  packsDir: string
  frontendDir: string
  sessionTtlMs: number
  cookieSecure: boolean
  bcryptRounds: number
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const dataDir = resolve(env.HISTORIA_DATA_DIR ?? join(repoRoot, 'data'))
  const sessionDays = envInt('HISTORIA_SESSION_DAYS', 30)
  return {
    port: envInt('HISTORIA_PORT', 3000),
    host: env.HISTORIA_HOST ?? '0.0.0.0',
    dataDir,
    dbPath: join(dataDir, 'historia.db'),
    packsDir: resolve(env.HISTORIA_PACKS_DIR ?? join(repoRoot, 'packs')),
    frontendDir: resolve(env.HISTORIA_FRONTEND_DIR ?? join(repoRoot, 'dist')),
    sessionTtlMs: sessionDays * 24 * 60 * 60 * 1000,
    cookieSecure: env.HISTORIA_COOKIE_SECURE === '1',
    bcryptRounds: envInt('HISTORIA_BCRYPT_ROUNDS', 12),
  }
}
