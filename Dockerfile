# syntax=docker/dockerfile:1
FROM node:25-alpine

ENV NODE_ENV=production
WORKDIR /app

# Install production dependencies exactly as locked
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force

COPY src ./src

# The official image's unprivileged user
USER node
EXPOSE 3000

HEALTHCHECK --interval=15s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:3000/health || exit 1

CMD ["node", "src/server.js"]
