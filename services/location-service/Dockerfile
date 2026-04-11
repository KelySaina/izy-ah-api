FROM node:20-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json tsconfig.base.json ./
COPY packages/shared-types/package.json ./packages/shared-types/
COPY packages/shared-utils/package.json ./packages/shared-utils/
COPY services/location-service/package.json ./services/location-service/

RUN npm ci

COPY packages/shared-types/ ./packages/shared-types/
RUN npm run build --workspace=packages/shared-types
COPY packages/shared-utils/ ./packages/shared-utils/
RUN npm run build --workspace=packages/shared-utils

COPY services/location-service/ ./services/location-service/
RUN npx prisma generate --schema=services/location-service/prisma/schema.prisma
RUN npm run build --workspace=services/location-service

FROM node:20-alpine
WORKDIR /app

COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages/shared-types/dist ./packages/shared-types/dist
COPY --from=builder /app/packages/shared-types/package.json ./packages/shared-types/
COPY --from=builder /app/packages/shared-utils/dist ./packages/shared-utils/dist
COPY --from=builder /app/packages/shared-utils/package.json ./packages/shared-utils/
COPY --from=builder /app/services/location-service/dist ./services/location-service/dist
COPY --from=builder /app/services/location-service/package.json ./services/location-service/
COPY --from=builder /app/services/location-service/prisma ./services/location-service/prisma
COPY --from=builder /app/services/location-service/node_modules/.prisma ./services/location-service/node_modules/.prisma
COPY --from=builder /app/package.json ./

WORKDIR /app/services/location-service
EXPOSE 4003
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/main"]
