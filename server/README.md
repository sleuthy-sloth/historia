# Historia server

Self-hosted backend for Historia: auth, pack API, progress sync, and
static hosting for the built frontend. See
[`docs/SELF_HOSTING.md`](../docs/SELF_HOSTING.md) for how to run it and
[`docs/PACK_AUTHORING.md`](../docs/PACK_AUTHORING.md) for the pack format.

## Run

```sh
npm install
npm start            # node src/index.ts (port 3000 by default)
```

## Develop

```sh
npm test             # node:test suite
npm run typecheck    # tsc --noEmit
npm run dev          # restart-on-change server
```

Node 24+ required — the server runs its TypeScript directly (type
stripping), so there is no build step.

## Layout

- `src/index.ts` — entry point
- `src/app.ts` — Fastify app assembly (routes live here)
- `src/config.ts` — environment variables
- `src/db.ts` — SQLite schema and queries
- `src/auth.ts` — email + password auth, sessions, rate limiting
- `src/progress.ts` — progress document sync (last-write-wins)
- `src/packs.ts` — pack loading (hot-reload from disk) and validation
- `src/packSchema.ts` — the pack format (Zod; mirrors `src/lib/types.ts`)
- `src/static.ts` — frontend static serving + SPA fallback
- `test/` — node:test suites
