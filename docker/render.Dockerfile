FROM node:22-bookworm-slim AS frontend-builder

WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci

COPY frontend/ ./
ARG VITE_API_URL=/api
ENV VITE_API_URL=$VITE_API_URL
RUN npm run build

FROM node:22-bookworm-slim

ENV NODE_ENV=production \
    PORT=10000 \
    DB_PATH=/tmp/savio.db \
    JWT_EXPIRES_IN=30m \
    COOKIE_SECURE=true \
    DEMO_MOSTRAR_CODIGO=false

RUN apt-get update \
  && apt-get install -y --no-install-recommends nginx gettext-base \
  && rm -f /etc/nginx/sites-enabled/default \
  && ln -sf /dev/stdout /var/log/nginx/access.log \
  && ln -sf /dev/stderr /var/log/nginx/error.log \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app/backend
COPY backend/package*.json ./
RUN npm ci --omit=dev --ignore-scripts \
  && node -e "const Database = require('better-sqlite3'); new Database(':memory:').close();"

COPY backend/src ./src
COPY --from=frontend-builder /app/frontend/dist /usr/share/nginx/html
COPY docker/render-nginx.conf.template /etc/nginx/render.conf.template
COPY docker/render-entrypoint.js /app/docker/render-entrypoint.js

EXPOSE 10000
CMD ["node", "/app/docker/render-entrypoint.js"]
