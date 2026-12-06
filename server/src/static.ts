import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { FastifyInstance } from 'fastify'
import fastifyStatic from '@fastify/static'

/**
 * Serves the built frontend (dist/) with an SPA fallback, plus pack files
 * under /packs/<pack-id>/.... In development the frontend may not be
 * built — then the API still works and / explains how to build it.
 *
 * The frontend must be built with VITE_BASE=/ for self-hosted use
 * (the GitHub Pages build uses /historia/). See docs/SELF_HOSTING.md.
 */

export async function registerStatic(app: FastifyInstance, frontendDir: string, packsDir: string): Promise<void> {
  // Pack files: /packs/rome/images/hero.webp -> packs/rome/images/hero.webp
  await app.register(fastifyStatic, {
    root: packsDir,
    prefix: '/packs/',
    decorateReply: false,
  })

  const indexHtml = join(frontendDir, 'index.html')
  if (!existsSync(indexHtml)) {
    app.get('/', async (_request, reply) => {
      return reply.send({
        ok: true,
        service: 'historia',
        frontend: 'not built',
        message:
          'The frontend has not been built yet. From the repo root, run: VITE_BASE=/ npm run build',
      })
    })
    return
  }

  // The SPA entry point, read once. (decorateReply is off, so there is no
  // reply.sendFile — the entry point is served from cached bytes.)
  const indexHtmlBytes = readFileSync(indexHtml)

  // The root path itself: fastify-static answers directories with a 403
  // when index serving is off, so serve the entry point explicitly.
  app.get('/', async (_request, reply) => {
    return reply.type('text/html').send(indexHtmlBytes)
  })

  await app.register(fastifyStatic, {
    root: frontendDir,
    prefix: '/',
    index: false,
    decorateReply: false,
  })

  // SPA fallback: anything that is not an API route or a static file is
  // the frontend. (Fastify runs this only when no other route matched.)
  app.setNotFoundHandler((request, reply) => {
    if (request.url.startsWith('/api/')) {
      return reply.status(404).send({ error: { message: 'Not found.' } })
    }
    return reply.type('text/html').send(indexHtmlBytes)
  })
}
