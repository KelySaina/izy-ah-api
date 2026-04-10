#!/bin/bash
set -e

echo "🚀 Setting up EventHub development environment..."

# Check prerequisites
command -v docker >/dev/null 2>&1 || { echo "Docker is required. Install it first."; exit 1; }
command -v node >/dev/null 2>&1 || { echo "Node.js is required. Install it first."; exit 1; }

# Copy env file if not exists
if [ ! -f .env ]; then
  cp .env.example .env
  echo "✅ Created .env from .env.example"
fi

# Generate JWT keys for development
mkdir -p keys
if [ ! -f keys/private.pem ]; then
  openssl genrsa -out keys/private.pem 2048
  openssl rsa -in keys/private.pem -pubout -out keys/public.pem
  echo "✅ Generated JWT key pair"
fi

# Install root dependencies
echo "📦 Installing root dependencies..."
npm install

# Install all service dependencies
echo "📦 Installing service dependencies..."
npx turbo run db:generate 2>/dev/null || true

# Start infrastructure
echo "🐳 Starting infrastructure services..."
docker compose up -d postgres-auth postgres-events postgres-locations postgres-attendance postgres-notifications postgres-payments redis nats

echo "⏳ Waiting for databases to be ready..."
sleep 5

# Run migrations
echo "🗄️  Running database migrations..."
for service in auth-service event-service location-service attendance-service notification-service payment-service; do
  echo "  → Migrating $service..."
  cd "services/$service"
  npx prisma migrate dev --name init --create-only 2>/dev/null || true
  npx prisma migrate deploy 2>/dev/null || true
  cd ../..
done

echo ""
echo "✅ Setup complete!"
echo ""
echo "To start all services:"
echo "  npm run dev"
echo ""
echo "To start with Docker:"
echo "  docker compose up"
echo ""
echo "GraphQL Playground: http://localhost:4000/graphql"
