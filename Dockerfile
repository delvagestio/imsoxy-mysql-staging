# syntax=docker/dockerfile:1

FROM node:22-alpine AS base
WORKDIR /app

# Install dependencies (menggunakan --legacy-peer-deps untuk kompatibilitas vite/esbuild)
FROM base AS deps
COPY package.json package-lock.json ./
RUN npm ci --legacy-peer-deps

# Build frontend assets
FROM deps AS builder
COPY . .
RUN npm run build

# Runtime image
FROM base AS runner
ENV NODE_ENV=production
ENV PORT=5001

COPY --from=deps /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY package.json ./
COPY server ./server
COPY public ./public
COPY migration_sql ./migration_sql
COPY scripts ./scripts
COPY index.html ./

RUN mkdir -p /app/storage/objects && chown -R node:node /app/storage
USER node

EXPOSE 5001

HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:${PORT}/health || exit 1

CMD ["node", "server/server.js"]
