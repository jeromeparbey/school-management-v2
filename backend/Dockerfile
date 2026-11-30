# ============================================================
# Backend School Management — Node.js 20
# ============================================================
FROM node:20-alpine AS builder
WORKDIR /app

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

COPY package*.json ./
COPY prisma ./prisma/
RUN npm ci --omit=dev && npx prisma generate

COPY --from=builder /app/dist ./dist

# Dossiers uploads/bulletins/recus (créés par server.ts mais on s'assure)
RUN mkdir -p /app/uploads /app/bulletins /app/recus

EXPOSE 5001

# Le serveur écoute sur PORT (5001 par défaut via env)
CMD ["node", "dist/server.js"]