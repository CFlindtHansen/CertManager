FROM node:20-bookworm-slim AS build

WORKDIR /app

RUN apt-get update \
  && apt-get install -y --no-install-recommends python3 make g++ \
  && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

# Keep only production deps for runtime layer
RUN npm prune --omit=dev


FROM node:20-bookworm-slim AS runtime

ENV NODE_ENV=production
ENV PORT=5000
ENV DB_PATH=/data/oces3.db

WORKDIR /app

RUN mkdir -p /data && chown -R node:node /data

COPY --from=build /app/package.json /app/package-lock.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist

USER node

EXPOSE 5000

CMD ["node", "dist/index.cjs"]

