# Historia — self-hosted image.
#
# Multi-stage build:
#   1. "build" compiles the React frontend with the root toolchain.
#      VITE_BASE=/ so the app serves from the server root (the GitHub
#      Pages build uses /historia/ instead; see vite.config.ts).
#   2. "run" is a slim Debian image with just Node, the server, the
#      built frontend, and the civilization packs.
#
# Debian (node:24-slim), not Alpine: better-sqlite3 ships prebuilt
# binaries for glibc, so no compiler toolchain is needed at install.
# On Alpine (musl) it would have to compile from source.

FROM node:24-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY index.html vite.config.ts tailwind.config.js postcss.config.js tsconfig.json ./
COPY src ./src
COPY public ./public
RUN VITE_BASE=/ npm run build

FROM node:24-slim AS run
ENV NODE_ENV=production
WORKDIR /app
COPY server/package.json server/package-lock.json ./server/
RUN cd server && npm ci --omit=dev
COPY server/src ./server/src
COPY --from=build /app/dist ./dist
COPY packs ./packs
RUN mkdir -p /app/data && chown -R node:node /app /app/data
USER node
ENV HISTORIA_PORT=3000
ENV HISTORIA_DATA_DIR=/app/data
ENV HISTORIA_PACKS_DIR=/app/packs
ENV HISTORIA_FRONTEND_DIR=/app/dist
EXPOSE 3000
CMD ["node", "server/src/index.ts"]
