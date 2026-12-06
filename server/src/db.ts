import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import Database from 'better-sqlite3'

/**
 * SQLite storage (better-sqlite3, synchronous API). One file holds
 * everything: users, sessions, and progress. Backing up the instance is
 * copying historia.db. WAL mode keeps reads from blocking writes.
 */

export interface UserRow {
  id: string
  email: string
  password_hash: string
  created_at: number
}

export interface SessionRow {
  id: string
  user_id: string
  created_at: number
  expires_at: number
  revoked_at: number | null
}

export interface ProgressRow {
  user_id: string
  data: string
  updated_at: number
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  revoked_at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);
CREATE TABLE IF NOT EXISTS progress (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  data TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);
`

export function openDb(dbPath: string): Database.Database {
  mkdirSync(dirname(dbPath), { recursive: true })
  const db = new Database(dbPath)
  db.pragma('journal_mode = WAL')
  db.pragma('foreign_keys = ON')
  db.exec(SCHEMA)
  return db
}

// ---------------------------------------------------------------------------
// Users
// ---------------------------------------------------------------------------

export function getUserByEmail(db: Database.Database, email: string): UserRow | undefined {
  return db.prepare('SELECT * FROM users WHERE email = ?').get(email) as UserRow | undefined
}

export function getUserById(db: Database.Database, id: string): UserRow | undefined {
  return db.prepare('SELECT * FROM users WHERE id = ?').get(id) as UserRow | undefined
}

export function createUser(
  db: Database.Database,
  user: { id: string; email: string; passwordHash: string; createdAt: number },
): void {
  db.prepare('INSERT INTO users (id, email, password_hash, created_at) VALUES (?, ?, ?, ?)').run(
    user.id,
    user.email,
    user.passwordHash,
    user.createdAt,
  )
}

// ---------------------------------------------------------------------------
// Sessions
// ---------------------------------------------------------------------------

export function createSession(
  db: Database.Database,
  session: { id: string; userId: string; createdAt: number; expiresAt: number },
): void {
  db.prepare('INSERT INTO sessions (id, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)').run(
    session.id,
    session.userId,
    session.createdAt,
    session.expiresAt,
  )
}

export function getSession(db: Database.Database, id: string): SessionRow | undefined {
  return db.prepare('SELECT * FROM sessions WHERE id = ?').get(id) as SessionRow | undefined
}

export function revokeSession(db: Database.Database, id: string, now: number): void {
  db.prepare('UPDATE sessions SET revoked_at = ? WHERE id = ?').run(now, id)
}

/** Delete sessions that are expired or revoked (housekeeping, not security). */
export function pruneSessions(db: Database.Database, now: number): void {
  db.prepare('DELETE FROM sessions WHERE expires_at <= ? OR revoked_at IS NOT NULL').run(now)
}

// ---------------------------------------------------------------------------
// Progress
// ---------------------------------------------------------------------------

export function getProgress(db: Database.Database, userId: string): ProgressRow | undefined {
  return db
    .prepare('SELECT * FROM progress WHERE user_id = ?')
    .get(userId) as ProgressRow | undefined
}

export function putProgress(
  db: Database.Database,
  userId: string,
  dataJson: string,
  updatedAt: number,
): void {
  db.prepare(
    `INSERT INTO progress (user_id, data, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at`,
  ).run(userId, dataJson, updatedAt)
}
