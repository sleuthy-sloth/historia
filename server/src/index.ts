import { loadConfig } from './config.ts'
import { openDb, pruneSessions } from './db.ts'
import { buildApp } from './app.ts'

/**
 * Historia self-hosted server entry point.
 *
 *   npm start                 # node src/index.ts
 *   HISTORIA_PORT=3000 npm start
 *
 * Serves the API on /api/*, pack files on /packs/*, and the built
 * frontend (dist/) with an SPA fallback. See docs/SELF_HOSTING.md.
 */

const config = loadConfig()
const db = openDb(config.dbPath)
pruneSessions(db, Date.now())

const app = await buildApp({ db, config })

try {
  await app.listen({ port: config.port, host: config.host })
  console.log(`Historia is running at http://${config.host === '0.0.0.0' ? 'localhost' : config.host}:${config.port}`)
  console.log(`  database: ${config.dbPath}`)
  console.log(`  packs:    ${config.packsDir}`)
  console.log(`  frontend: ${config.frontendDir}`)
} catch (err) {
  app.log.error(err)
  process.exit(1)
}

const shutdown = async (): Promise<void> => {
  await app.close()
  db.close()
  process.exit(0)
}
process.on('SIGINT', () => void shutdown())
process.on('SIGTERM', () => void shutdown())
