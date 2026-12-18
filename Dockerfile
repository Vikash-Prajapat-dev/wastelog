FROM node:24-alpine AS base
RUN apk add --no-cache openssl
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS build
COPY package.json package-lock.json ./
COPY prisma ./prisma
RUN npm ci
COPY . .
RUN npm run build \
  && npm prune --omit=dev \
  && npx prisma generate

FROM base AS runner
ENV NODE_ENV=production
COPY --from=build /app/package.json /app/next.config.mjs ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/prisma ./prisma
COPY --from=build --chown=node:node /app/.next ./.next
USER node
EXPOSE 3010
CMD ["sh", "-c", "npx prisma migrate deploy && npx next start -p 3010"]
