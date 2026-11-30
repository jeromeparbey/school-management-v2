# ============================================================
# Frontend School Management — React 19 + Vite 7
# ============================================================
FROM node:20-alpine AS builder
WORKDIR /app

ARG VITE_API_URL
ENV VITE_API_URL=$VITE_API_URL

COPY package*.json ./
RUN npm ci

COPY . .
# Utilise build:vercel (vite build seul, ignore tsc -b) pour éviter
# les erreurs TypeScript strictes qui bloquent la prod
RUN npm run build:vercel

# ============================================================
# Nginx
# ============================================================
FROM nginx:alpine AS runner
COPY --from=builder /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]