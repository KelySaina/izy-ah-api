FROM node:20-alpine AS builder
WORKDIR /app

# Copy root workspace manifests
COPY package.json package-lock.json tsconfig.base.json ./
COPY packages/shared-types/package.json ./packages/shared-types/
COPY packages/shared-utils/package.json ./packages/shared-utils/
COPY services/auth-service/package.json ./services/auth-service/

# Install all workspace dependencies
RUN npm ci

# Build shared packages
COPY packages/shared-types/ ./packages/shared-types/
RUN npm run build --workspace=packages/shared-types
COPY packages/shared-utils/ ./packages/shared-utils/
RUN npm run build --workspace=packages/shared-utils

# Copy service source, generate Prisma client, and build
COPY services/auth-service/ ./services/auth-service/
RUN npx prisma generate --schema=services/auth-service/prisma/schema.prisma
RUN npm run build --workspace=services/auth-service

FROM node:20-alpine
WORKDIR /app

COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages/shared-types/dist ./packages/shared-types/dist
COPY --from=builder /app/packages/shared-types/package.json ./packages/shared-types/
COPY --from=builder /app/packages/shared-utils/dist ./packages/shared-utils/dist
COPY --from=builder /app/packages/shared-utils/package.json ./packages/shared-utils/
COPY --from=builder /app/services/auth-service/dist ./services/auth-service/dist
COPY --from=builder /app/services/auth-service/package.json ./services/auth-service/
COPY --from=builder /app/services/auth-service/prisma ./services/auth-service/prisma
COPY --from=builder /app/services/auth-service/node_modules/.prisma ./services/auth-service/node_modules/.prisma
COPY --from=builder /app/package.json ./

WORKDIR /app/services/auth-service
EXPOSE 4001 50051
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/main"]
