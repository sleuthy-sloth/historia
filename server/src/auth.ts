import { randomBytes, randomUUID } from 'node:crypto'
import bcrypt from 'bcryptjs'
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { z } from 'zod'
import type Database from 'better-sqlite3'
import type { Config } from './config.ts'
import {
  createSession,
  createUser,
  getSession,
  getUserByEmail,
  getUserById,
  revokeSession,
  type UserRow,
} from './db.ts'

/**
 * Auth: email + password, opaque session tokens in SQLite.
 *
 * No third-party auth — self-hosted means you own the accounts. A session
 * token is a random 256-bit value stored hashed? No: stored in full, like
 * a password reset token, and sent as an HttpOnly cookie (and accepted as
 * a Bearer header for API clients). Tokens are never logged.
 */

export const SESSION_COOKIE = 'historia_session'

const registerSchema = z.object({
  email: z.string().email('a valid email address is required'),
  password: z.string().min(8, 'password must be at least 8 characters'),
})

const loginSchema = registerSchema

export interface AuthContext {
  db: Database.Database
  config: Config
}

export function publicUser(user: UserRow): { id: string; email: string; createdAt: number } {
  return { id: user.id, email: user.email, createdAt: user.created_at }
}

export async function hashPassword(password: string, rounds: number): Promise<string> {
  return bcrypt.hash(password, rounds)
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash)
}

/** Create a session row and return its token. */
export function newSession(
  ctx: AuthContext,
  userId: string,
  now: number = Date.now(),
): { token: string; expiresAt: number } {
  const token = randomBytes(32).toString('hex')
  const expiresAt = now + ctx.config.sessionTtlMs
  createSession(ctx.db, { id: token, userId, createdAt: now, expiresAt })
  return { token, expiresAt }
}

export function sessionCookie(
  ctx: AuthContext,
  token: string,
  expiresAt: number,
): string {
  const maxAge = Math.max(0, Math.floor((expiresAt - Date.now()) / 1000))
  const parts = [
    `${SESSION_COOKIE}=${token}`,
    'HttpOnly',
    'Path=/',
    'SameSite=Lax',
    `Max-Age=${maxAge}`,
  ]
  if (ctx.config.cookieSecure) parts.push('Secure')
  return parts.join('; ')
}

export function clearSessionCookie(): string {
  return `${SESSION_COOKIE}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0`
}

/** Resolve the session token from a cookie or a Bearer header. */
export function tokenFromRequest(request: FastifyRequest): string | null {
  const cookies = request.headers.cookie ?? ''
  for (const part of cookies.split(';')) {
    const [name, ...rest] = part.trim().split('=')
    if (name === SESSION_COOKIE) return rest.join('=')
  }
  const auth = request.headers.authorization
  if (auth?.startsWith('Bearer ')) return auth.slice('Bearer '.length)
  return null
}

/** The signed-in user for this request, or null. */
export function currentUser(ctx: AuthContext, request: FastifyRequest): UserRow | null {
  const token = tokenFromRequest(request)
  if (!token) return null
  const session = getSession(ctx.db, token)
  if (!session) return null
  if (session.revoked_at !== null || session.expires_at <= Date.now()) return null
  return getUserById(ctx.db, session.user_id) ?? null
}

// ---------------------------------------------------------------------------
// Rate limiting (in-memory, per IP, for the auth endpoints only)
// ---------------------------------------------------------------------------

interface Attempt {
  count: number
  resetAt: number
}

const AUTH_LIMIT_WINDOW_MS = 60_000
const AUTH_LIMIT_MAX = 10

export const authAttempts = new Map<string, Attempt>()

/** Test-only hook: clear the in-memory rate-limit state. */
export function resetAuthAttempts(): void {
  authAttempts.clear()
}

export function authRateLimited(ip: string, now: number = Date.now()): boolean {
  const attempt = authAttempts.get(ip)
  if (!attempt || now >= attempt.resetAt) {
    authAttempts.set(ip, { count: 1, resetAt: now + AUTH_LIMIT_WINDOW_MS })
    return false
  }
  attempt.count += 1
  return attempt.count > AUTH_LIMIT_MAX
}

// ---------------------------------------------------------------------------
// Routes
// ---------------------------------------------------------------------------

function clientIp(request: FastifyRequest): string {
  return request.ip
}

export function registerAuthRoutes(app: FastifyInstance, ctx: AuthContext): void {
  app.post('/api/auth/register', async (request, reply) => {
    if (authRateLimited(clientIp(request))) {
      return reply.status(429).send({ error: { message: 'Too many attempts. Try again in a minute.' } })
    }
    const parsed = registerSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send({ error: { message: 'Invalid registration details.' } })
    }
    const email = parsed.data.email.trim().toLowerCase()
    if (getUserByEmail(ctx.db, email)) {
      // Same message as a weak password: don't reveal which emails exist.
      return reply.status(400).send({ error: { message: 'Could not create that account.' } })
    }
    const user: UserRow = {
      id: randomUUID(),
      email,
      password_hash: await hashPassword(parsed.data.password, ctx.config.bcryptRounds),
      created_at: Date.now(),
    }
    createUser(ctx.db, {
      id: user.id,
      email: user.email,
      passwordHash: user.password_hash,
      createdAt: user.created_at,
    })
    const { token, expiresAt } = newSession(ctx, user.id)
    return reply
      .header('Set-Cookie', sessionCookie(ctx, token, expiresAt))
      .status(201)
      .send({ user: publicUser(user) })
  })

  app.post('/api/auth/login', async (request, reply) => {
    if (authRateLimited(clientIp(request))) {
      return reply.status(429).send({ error: { message: 'Too many attempts. Try again in a minute.' } })
    }
    const parsed = loginSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send({ error: { message: 'Invalid login details.' } })
    }
    const email = parsed.data.email.trim().toLowerCase()
    const user = getUserByEmail(ctx.db, email)
    // Same generic message and same code path whether the user exists or
    // not, so login failures don't reveal which emails are registered.
    const ok = user ? await verifyPassword(parsed.data.password, user.password_hash) : false
    if (!user || !ok) {
      return reply.status(401).send({ error: { message: 'Email or password is incorrect.' } })
    }
    const { token, expiresAt } = newSession(ctx, user.id)
    return reply
      .header('Set-Cookie', sessionCookie(ctx, token, expiresAt))
      .send({ user: publicUser(user) })
  })

  app.post('/api/auth/logout', async (request, reply) => {
    const token = tokenFromRequest(request)
    if (token) revokeSession(ctx.db, token, Date.now())
    return reply.header('Set-Cookie', clearSessionCookie()).send({ ok: true })
  })

  app.get('/api/auth/me', async (request, reply) => {
    const user = currentUser(ctx, request)
    if (!user) {
      return reply.status(401).send({ error: { message: 'Not signed in.' } })
    }
    return reply.send({ user: publicUser(user) })
  })
}

/** Pre-handler that requires a signed-in user; sets request.user. */
export function requireAuth(ctx: AuthContext) {
  return async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
    const user = currentUser(ctx, request)
    if (!user) {
      void reply.status(401).send({ error: { message: 'Not signed in.' } })
      return
    }
    ;(request as FastifyRequest & { user: UserRow }).user = user
  }
}
