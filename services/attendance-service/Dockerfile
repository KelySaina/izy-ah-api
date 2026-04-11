FROM node:20-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json tsconfig.base.json ./
COPY packages/shared-types/package.json ./packages/shared-types/
COPY packages/shared-utils/package.json ./packages/shared-utils/
COPY services/attendance-service/package.json ./services/attendance-service/

RUN npm ci

COPY packages/shared-types/ ./packages/shared-types/
RUN npm run build --workspace=packages/shared-types
COPY packages/shared-utils/ ./packages/shared-utils/
RUN npm run build --workspace=packages/shared-utils

COPY services/attendance-service/ ./services/attendance-service/
RUN npx prisma generate --schema=services/attendance-service/prisma/schema.prisma
RUN npm run build --workspace=services/attendance-service

FROM node:20-alpine
WORKDIR /app

COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages/shared-types/dist ./packages/shared-types/dist
COPY --from=builder /app/packages/shared-types/package.json ./packages/shared-types/
COPY --from=builder /app/packages/shared-utils/dist ./packages/shared-utils/dist
COPY --from=builder /app/packages/shared-utils/package.json ./packages/shared-utils/
COPY --from=builder /app/services/attendance-service/dist ./services/attendance-service/dist
COPY --from=builder /app/services/attendance-service/package.json ./services/attendance-service/
COPY --from=builder /app/services/attendance-service/prisma ./services/attendance-service/prisma
COPY --from=builder /app/services/attendance-service/node_modules/.prisma ./services/attendance-service/node_modules/.prisma
COPY --from=builder /app/package.json ./

WORKDIR /app/services/attendance-service
EXPOSE 4004
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/main"]
