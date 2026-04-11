FROM node:20-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json tsconfig.base.json ./
COPY packages/shared-types/package.json ./packages/shared-types/
COPY packages/shared-utils/package.json ./packages/shared-utils/
COPY services/notification-service/package.json ./services/notification-service/

RUN npm ci

COPY packages/shared-types/ ./packages/shared-types/
RUN npm run build --workspace=packages/shared-types
COPY packages/shared-utils/ ./packages/shared-utils/
RUN npm run build --workspace=packages/shared-utils

COPY services/notification-service/ ./services/notification-service/
RUN npx prisma generate --schema=services/notification-service/prisma/schema.prisma
RUN npm run build --workspace=services/notification-service

FROM node:20-alpine
WORKDIR /app

COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages/shared-types/dist ./packages/shared-types/dist
COPY --from=builder /app/packages/shared-types/package.json ./packages/shared-types/
COPY --from=builder /app/packages/shared-utils/dist ./packages/shared-utils/dist
COPY --from=builder /app/packages/shared-utils/package.json ./packages/shared-utils/
COPY --from=builder /app/services/notification-service/dist ./services/notification-service/dist
COPY --from=builder /app/services/notification-service/package.json ./services/notification-service/
COPY --from=builder /app/services/notification-service/prisma ./services/notification-service/prisma
COPY --from=builder /app/services/notification-service/node_modules/.prisma ./services/notification-service/node_modules/.prisma
COPY --from=builder /app/package.json ./

WORKDIR /app/services/notification-service
EXPOSE 4005
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/main"]
