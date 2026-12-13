# ---- web app: React + TypeScript, built with Vite
FROM node:24-slim AS web
WORKDIR /build
COPY web/package.json web/package-lock.json ./web/
RUN cd web && npm ci
COPY web ./web
COPY src/units.js ./src/units.js
RUN cd web && npm run build

# ---- server
FROM node:24-slim
WORKDIR /app
# pickup times ("at six thirty") are read in the server's timezone; .env can override it
ENV NODE_ENV=production TZ=Asia/Kolkata

# ffmpeg converts WhatsApp voice notes for speech-to-text
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY server.js ./
COPY src ./src
COPY profiles ./profiles
COPY discover ./discover
COPY --from=web /build/web/dist ./web/dist

# runtime data (orders, shops, signing key) lives here and is mounted as a volume
RUN mkdir data && chown node:node data
USER node

EXPOSE 3000
CMD ["node", "server.js"]
