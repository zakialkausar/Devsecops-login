
FROM node:24-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --omit=dev

COPY --chown=node:node server.js db.js monitoring-routes.js ./
COPY --chown=node:node public ./public

RUN mkdir -p /app/database \
    && chown -R node:node /app/database

ENV NODE_ENV=production
ENV PORT=3000
ENV DB_PATH=/app/database/users.db

EXPOSE 3000

USER node

CMD ["node", "server.js"]
