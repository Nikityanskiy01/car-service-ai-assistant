FROM node:22-alpine@sha256:c610fcdfb1d5b4740dd70c284ed3cb16bb857e0f7166196e36a5501df7a3aa32 AS deps

WORKDIR /app

COPY package.json package-lock.json ./
COPY backend/package.json ./backend/
COPY frontend/package.json ./frontend/
RUN npm ci --omit=dev --workspace=car-service-ai-assistant-api --include-workspace-root=false

COPY backend/prisma ./backend/prisma
WORKDIR /app/backend
RUN npx prisma generate

FROM node:22-alpine@sha256:c610fcdfb1d5b4740dd70c284ed3cb16bb857e0f7166196e36a5501df7a3aa32 AS runner

# Кириллица в PDF (заявки, консультации, сервисная книжка)
RUN apk add --no-cache ttf-dejavu

WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/backend ./backend
COPY package.json ./package.json
COPY backend/package.json ./backend/package.json
COPY backend/src ./backend/src
COPY backend/prisma ./backend/prisma

RUN chown -R node:node /app
USER node

WORKDIR /app/backend

ENV NODE_ENV=production
ENV PORT=3000

EXPOSE 3000

CMD ["sh", "-c", "npx prisma migrate deploy && node --import tsx src/server.ts"]
