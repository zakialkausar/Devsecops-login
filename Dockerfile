
# Stage 1: Build aplikasi
FROM node:24-alpine AS builder

RUN apk upgrade --no-cache

WORKDIR /app

COPY package*.json ./
RUN npm ci --omit=dev

COPY server.js db.js monitoring-routes.js ./
COPY public ./public

# Stage 2: Runtime aplikasi
FROM node:24-alpine AS runtime

RUN apk upgrade --no-cache

# Hapus npm dan npx dari image runtime
RUN rm -rf /usr/local/lib/node_modules/npm \
    /usr/local/bin/npm \
    /usr/local/bin/npx

WORKDIR /app


ENV NODE_ENV=production
ENV PORT=3000
ENV DB_PATH=/app/database/users.db

COPY --from=builder --chown=node:node /app/node_modules ./node_modules
COPY --from=builder --chown=node:node /app/server.js /app/db.js /app/monitoring-routes.js ./
COPY --from=builder --chown=node:node /app/public ./public

# Hapus tar dari runtime setelah proses build selesai
RUN rm -rf /app/node_modules/tar

RUN mkdir -p /app/database \
    && chown -R node:node /app/database

EXPOSE 3000

USER node

CMD ["node", "server.js"]
