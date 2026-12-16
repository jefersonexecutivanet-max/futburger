# syntax=docker/dockerfile:1

FROM node:24-bookworm-slim AS web-build
WORKDIR /app/web
COPY web/package.json web/package-lock.json ./
RUN npm ci
COPY web/ ./
RUN npm run build

FROM node:24-bookworm-slim AS server
ENV NODE_ENV=production \
    PORT=3001 \
    DATABASE_PATH=/data/futburger.db
WORKDIR /app/server
COPY server/package.json server/package-lock.json ./
RUN npm ci --omit=dev
COPY server/ ./
COPY --from=web-build /app/web/dist /app/web/dist
RUN mkdir -p /data
VOLUME ["/data"]
EXPOSE 3001
CMD ["node", "src/index.js"]
