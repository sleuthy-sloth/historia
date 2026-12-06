# Self-hosting Historia

Historia is a free, open-source history-learning platform (MIT). You can
run your own instance — your server, your users, your data. No third-party
accounts, no tracking, no hosted backend.

One instance serves everything: the app itself, the civilization packs,
accounts, and progress sync.

## Quick start (Docker Compose)

Requirements: Docker with Compose v2.

```sh
git clone https://github.com/sleuthy-sloth/historia.git
cd historia
docker compose up
```

Open http://localhost:3000. Create an account (email + password) from the
Settings page, and your progress syncs to your server.

- **Data** lives in the `historia-data` Docker volume (SQLite file
  `historia.db`). It survives restarts and rebuilds.
- **Packs** are bind-mounted from `./packs` (read-only). Add a
  civilization by dropping its folder into `./packs` — the server picks
  it up without a restart. See [PACK_AUTHORING.md](./PACK_AUTHORING.md).

### Backing up

```sh
docker compose cp historia:/app/data/historia.db ./historia-backup.db
```

Restoring is the reverse (`docker compose cp` the file back, then
`docker compose restart`). The whole instance is that one file.

### Serving over HTTPS

Put the container behind a reverse proxy (Caddy, nginx, Traefik) that
terminates TLS, and set `HISTORIA_COOKIE_SECURE=1` in
`docker-compose.yml` so the session cookie is only sent over HTTPS.
The app itself never needs to know about certificates.

## Bare-metal (Node)

Requirements: Node.js 24 or newer. No build tools are needed — the
server runs its TypeScript directly, and `better-sqlite3` ships prebuilt
binaries for glibc Linux, macOS, and Windows.

```sh
git clone https://github.com/sleuthy-sloth/historia.git
cd historia
npm ci && VITE_BASE=/ npm run build   # build the frontend for root serving
cd server && npm ci --omit=dev && cd ..
node server/src/index.ts
```

Open http://localhost:3000. By default the database is written to
`./data/historia.db` and packs are read from `./packs`.

To run it as a service, use your platform's supervisor (systemd,
launchd, PM2, …) with the same command and a working directory of the
repo root.

## Configuration

All settings are environment variables. Defaults are safe for local use.

| Variable | Default | What it does |
|---|---|---|
| `HISTORIA_PORT` | `3000` | Port to listen on |
| `HISTORIA_HOST` | `0.0.0.0` | Bind address |
| `HISTORIA_DATA_DIR` | `<repo>/data` | Where `historia.db` lives |
| `HISTORIA_PACKS_DIR` | `<repo>/packs` | Where civilization packs live |
| `HISTORIA_FRONTEND_DIR` | `<repo>/dist` | Built frontend to serve |
| `HISTORIA_SESSION_DAYS` | `30` | How long a login lasts |
| `HISTORIA_COOKIE_SECURE` | `0` | Set to `1` when serving over HTTPS |
| `HISTORIA_BCRYPT_ROUNDS` | `12` | Password hashing cost |

## How the pieces fit

```
browser ──► Fastify server (server/src)
              ├── /api/health, /api/auth/*, /api/progress   (JSON API)
              ├── /api/packs, /api/packs/:id                (pack JSON)
              ├── /packs/<pack-id>/images/...               (pack art)
              └── / (the built frontend, SPA fallback)
                         ▲
              SQLite file (users, sessions, progress)
              packs/ directory (civilizations, hot-reloaded)
```

- **Accounts** are email + password, hashed with bcrypt. Sessions are
  random tokens in SQLite, sent as an `HttpOnly` cookie (and accepted as
  a `Bearer` token for API clients). They expire after 30 days.
- **Progress sync** is whole-document, last-write-wins: the app keeps
  its local copy as the source of truth and uploads it when it changes;
  on sign-in it downloads the server copy when the server's is newer.
  See the API section below.
- **Packs** are validated on load. A broken pack is skipped and reported
  in `GET /api/packs` (`loadErrors`) — it can never take the server down.
- **The static demo** on GitHub Pages is unaffected: it is the same
  frontend with local-only progress and no server. Self-hosting adds
  accounts, sync, and community packs; it does not change the demo.

## API reference

All API responses are JSON. Errors look like
`{ "error": { "message": "..." } }`.

### Auth

| Method & path | Body | Notes |
|---|---|---|
| `POST /api/auth/register` | `{ email, password }` | Password ≥ 8 chars. Returns `{ user }`, sets the session cookie. |
| `POST /api/auth/login` | `{ email, password }` | Returns `{ user }`, sets the session cookie. |
| `POST /api/auth/logout` | — | Revokes the session, clears the cookie. |
| `GET /api/auth/me` | — | Returns `{ user }` or 401. |

Login and registration are rate-limited (10 attempts per minute per IP).

### Packs

| Method & path | Notes |
|---|---|
| `GET /api/packs` | List metadata for every valid pack, plus `loadErrors` for packs that failed to load. |
| `GET /api/packs/:id` | The full pack JSON, with `heroImageUrl` and `mascot.imageUrl` resolved to `/packs/<id>/…` URLs. |

### Progress

Requires a signed-in user (cookie or `Authorization: Bearer <token>`).

| Method & path | Notes |
|---|---|
| `GET /api/progress` | Returns the stored document plus `updatedAt` (or an empty document with `updatedAt: null`). |
| `PUT /api/progress` | Replaces the stored document; returns it with the new `updatedAt` (server clock). |

The progress document mirrors the frontend's local store
(`src/lib/db.ts`, `src/lib/review.ts`):

```json
{
  "version": 1,
  "lessons": [
    { "lessonId": "rome-1-1", "completedAt": 1764970000000, "bestScore": 90, "attempts": 2 }
  ],
  "concepts": [
    { "conceptId": "rome-founded-753", "lessonId": "rome-1-1", "intervalIndex": 2,
      "streak": 3, "nextReviewAt": 1765056400000, "lastReviewedAt": 1764970000000,
      "timesReviewed": 4, "timesCorrect": 3 }
  ]
}
```

- `lessons`: one row per completed lesson (best score kept, attempts counted).
- `concepts`: one row per concept met, with its spaced-review schedule.
  `intervalIndex` is an index into `[1, 3, 7, 14, 30, 60, 120]` days.

## Developing the server

```sh
cd server
npm install          # installs dependencies + type definitions
npm test             # node:test suite (auth, packs, progress, rate limiting)
npm run typecheck    # tsc --noEmit
npm run dev          # restart-on-change server on port 3000
```

Tests build throwaway apps against temporary databases and the real
`packs/` directory; they never touch your live data.

## Security notes

- Passwords are bcrypt-hashed (cost 12); plaintext passwords are never
  stored or logged, and neither are session tokens.
- Users can only read or write their own progress row (enforced by the
  session, not by trusting a client-supplied user id).
- Auth endpoints are rate-limited; sessions expire and can be revoked by
  signing out.
- Pack files are served read-only and path traversal outside the packs
  directory is blocked.
- This is a small self-hosted app, not a hardened multi-tenant service:
  keep it behind your reverse proxy, keep Node updated, and back up the
  database file.
