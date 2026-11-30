# ============================================================
# Backend School Management — Node.js 20
# ============================================================
FROM node:20-alpine AS builder
WORKDIR /app

# DATABASE_URL factice : prisma generate lit le schéma mais ne se connecte pas
ARG DATABASE_URL="postgresql://placeholder:placeholder@localhost:5432/placeholder"
ENV DATABASE_URL=${DATABASE_URL}

COPY package*.json ./
COPY prisma ./prisma/
RUN npm ci

COPY . .
RUN npx prisma generate
RUN npm run build

# ============================================================
# Image runtime
# ============================================================
FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

ARG DATABASE_URL="postgresql://placeholder:placeholder@localhost:5432/placeholder"
ENV DATABASE_URL=${DATABASE_URL}

COPY package*.json ./
COPY prisma ./prisma/
RUN npm ci --omit=dev && npx prisma generate

COPY --from=builder /app/dist ./dist

RUN mkdir -p /app/uploads /app/bulletins /app/recus

EXPOSE 5001

CMD ["node", "dist/server.js"]