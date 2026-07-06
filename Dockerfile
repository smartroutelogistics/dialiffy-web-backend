# =========================================================================
# Dialiffy Backend (NestJS Monorepo) — Production Dockerfile
# Builds the apps that exist in source: client (port 8083), admin (port 3000)
# tsc-alias rewrites @/ path aliases in dist/ so runtime needs no extra setup
# =========================================================================

# ---------- Stage 1: deps (full install for build) ----------------------
FROM node:22-bookworm-slim AS deps
WORKDIR /app

# OS deps for native modules (bcrypt, sharp, etc.)
RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 make g++ \
 && rm -rf /var/lib/apt/lists/*

COPY package*.json ./
RUN npm ci --legacy-peer-deps

# ---------- Stage 2: builder --------------------------------------------
FROM node:22-bookworm-slim AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Install tsc-alias locally (without modifying package.json) and use it
# to rewrite "@/..." path-aliases into relative requires inside dist/.
# This means the runtime needs no path-resolver hooks.
RUN npm install --no-save tsc-alias \
 && npm run build \
 && npx tsc-alias -p tsconfig.json

# ---------- Stage 3: prod-deps (minimal runtime install) ----------------
FROM node:22-bookworm-slim AS prod-deps
WORKDIR /app
COPY package*.json ./
RUN npm ci --legacy-peer-deps --omit=dev

# ---------- Stage 4: runtime --------------------------------------------
FROM node:22-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production

# Healthcheck tool
RUN apt-get update && apt-get install -y --no-install-recommends \
      curl \
 && rm -rf /var/lib/apt/lists/*

# Non-root user
RUN groupadd -g 1001 nodejs && useradd -m -u 1001 -g nodejs nodejs

# Compiled JS + runtime deps + package metadata
COPY --from=builder    --chown=nodejs:nodejs /app/dist           ./dist
COPY --from=prod-deps  --chown=nodejs:nodejs /app/node_modules   ./node_modules
COPY --from=builder    --chown=nodejs:nodejs /app/package*.json  ./

# config/ is mounted from host via docker-compose (so secrets stay outside the image)

USER nodejs

# Default = client app. docker-compose overrides per service.
EXPOSE 8083 3000
CMD ["node", "dist/apps/client/main.js"]
