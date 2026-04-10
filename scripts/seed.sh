#!/bin/bash
set -e

echo "🌱 Seeding databases with test data..."

# Auth DB seed
PGPASSWORD="${AUTH_DB_PASSWORD:-auth_secret_password}" psql -h localhost -p 5432 -U auth_user -d auth_db <<'EOF'
INSERT INTO users (id, email, password_hash, name, role, is_active, created_at, updated_at)
VALUES
  ('00000000-0000-0000-0000-000000000001', 'admin@eventhub.dev', '$2b$12$LJ3m4w0GxFvEgxMqFqjNmuVmpBfBIIBkf0s.NRE9PkVMDxK2y2A.i', 'Admin User', 'ADMIN', true, NOW(), NOW()),
  ('00000000-0000-0000-0000-000000000002', 'organizer@eventhub.dev', '$2b$12$LJ3m4w0GxFvEgxMqFqjNmuVmpBfBIIBkf0s.NRE9PkVMDxK2y2A.i', 'Test Organizer', 'ORGANIZER', true, NOW(), NOW()),
  ('00000000-0000-0000-0000-000000000003', 'attendee@eventhub.dev', '$2b$12$LJ3m4w0GxFvEgxMqFqjNmuVmpBfBIIBkf0s.NRE9PkVMDxK2y2A.i', 'Test Attendee', 'ATTENDEE', true, NOW(), NOW())
ON CONFLICT (email) DO NOTHING;
EOF

# Location DB seed
PGPASSWORD="${LOCATIONS_DB_PASSWORD:-locations_secret_password}" psql -h localhost -p 5434 -U locations_user -d locations_db <<'EOF'
INSERT INTO locations (id, name, address, city, country, postal_code, latitude, longitude, type, created_at, updated_at)
VALUES
  ('10000000-0000-0000-0000-000000000001', 'Le Petit Palais', 'Avenue Winston Churchill', 'Paris', 'FR', '75008', 48.8661, 2.3140, 'INDOOR', NOW(), NOW()),
  ('10000000-0000-0000-0000-000000000002', 'Parc des Buttes-Chaumont', '1 Rue Botzaris', 'Paris', 'FR', '75019', 48.8809, 2.3825, 'OUTDOOR', NOW(), NOW()),
  ('10000000-0000-0000-0000-000000000003', 'Online Event Space', 'Virtual', 'Virtual', 'XX', NULL, 0, 0, 'VIRTUAL', NOW(), NOW())
ON CONFLICT (id) DO NOTHING;
EOF

# Event DB seed
PGPASSWORD="${EVENTS_DB_PASSWORD:-events_secret_password}" psql -h localhost -p 5433 -U events_user -d events_db <<'EOF'
INSERT INTO events (id, title, description, slug, type, status, start_date, location_id, organizer_id, min_attendees, max_attendees, pricing_type, price, currency, tags, is_public, created_at, updated_at)
VALUES
  ('20000000-0000-0000-0000-000000000001', 'Yoga au Parc', 'Outdoor yoga session for all levels', 'yoga-au-parc-a3f8b2c1', 'MEETUP', 'PUBLISHED', NOW() + INTERVAL '7 days', '10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000002', 5, 30, 'PAF', 3.50, 'EUR', ARRAY['yoga', 'outdoor'], true, NOW(), NOW()),
  ('20000000-0000-0000-0000-000000000002', 'Tech Meetup Paris', 'Monthly tech meetup', 'tech-meetup-paris-b4e9c3d2', 'MEETUP', 'PUBLISHED', NOW() + INTERVAL '14 days', '10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000002', 10, 200, 'FREE', NULL, 'EUR', ARRAY['tech', 'meetup'], true, NOW(), NOW()),
  ('20000000-0000-0000-0000-000000000003', 'Online Workshop: GraphQL', 'Learn GraphQL Federation', 'online-workshop-graphql-c5f0d4e3', 'WORKSHOP', 'DRAFT', NOW() + INTERVAL '21 days', '10000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000002', 3, 50, 'COTISATION', 15.00, 'EUR', ARRAY['workshop', 'graphql'], true, NOW(), NOW())
ON CONFLICT (id) DO NOTHING;
EOF

echo "✅ Seed data inserted!"
echo ""
echo "Test accounts (password: 'password123' for all):"
echo "  admin@eventhub.dev     (ADMIN)"
echo "  organizer@eventhub.dev (ORGANIZER)"
echo "  attendee@eventhub.dev  (ATTENDEE)"
