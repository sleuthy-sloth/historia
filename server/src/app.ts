import Fastify, { type FastifyInstance } from 'fastify'
import type Database from 'better-sqlite3'
import type { Config } from './config.ts'
import { PackStore } from './packs.ts'
import { withPackUrls } from './packSchema.ts'
import { registerAuthRoutes, type AuthContext } from './auth.ts'
import { registerProgressRoutes } from './progress.ts'
import { registerStatic } from './static.ts'

/**
 * Build the Fastify app. Exported separately from index.ts so tests can
 * build an app against a temporary database and pack directory.
 */

export interface AppOptions {
  db: Database.Database
  config: Config
}

export async function buildApp({ db, config }: AppOptions): Promise<FastifyInstance> {
  const app = Fastify({ logger: false })
  const ctx: AuthContext = { db, config }
  const packs = new PackStore(config.packsDir)

  app.setErrorHandler((error, _request, reply) => {
    const message = error instanceof Error ? error.message : 'Something went wrong.'
    const status =
      error instanceof Error && 'statusCode' in error ? (error.statusCode as number) : 500
    if (status >= 500) {
      app.log.error(error)
      return reply.status(500).send({ error: { message: 'Something went wrong.' } })
    }
    return reply.status(status).send({ error: { message } })
  })

  // -- Health ---------------------------------------------------------------
  app.get('/api/health', async () => {
    return { ok: true, service: 'historia', packs: packs.all().length }
  })

  // -- Auth + progress -------------------------------------------------------
  registerAuthRoutes(app, ctx)
  registerProgressRoutes(app, ctx)

  // -- Packs -----------------------------------------------------------------
  app.get('/api/packs', async () => {
    const all = packs.all()
    return {
      packs: all.map((p) => ({
        id: p.id,
        name: p.name,
        tagline: p.tagline,
        spanLabel: p.spanLabel,
        color: p.color,
        description: p.description,
        author: p.author,
        license: p.license,
        packVersion: p.packVersion,
        eras: p.eras.length,
        lessons: p.eras.reduce((n, e) => n + e.lessons.length, 0),
        heroImageUrl: p.heroImage ? `/packs/${p.id}/${p.heroImage}` : null,
        mascotImageUrl: `/packs/${p.id}/${p.mascot.image}`,
        mascotName: p.mascot.name,
      })),
      loadErrors: packs.loadErrors(),
    }
  })

  app.get('/api/packs/:id', async (request, reply) => {
    const { id } = request.params as { id: string }
    const pack = packs.get(id)
    if (!pack) {
      return reply.status(404).send({ error: { message: `No pack named "${id}".` } })
    }
    return reply.send(withPackUrls(pack))
  })

  // -- Static frontend + pack files ------------------------------------------
  await registerStatic(app, config.frontendDir, config.packsDir)

  return app
}
