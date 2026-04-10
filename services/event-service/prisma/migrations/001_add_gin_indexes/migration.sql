-- GIN index on tags array for fast hasSome/hasEvery queries
CREATE INDEX IF NOT EXISTS idx_events_tags ON events USING GIN (tags);

-- Full-text search GIN index on title + description
CREATE INDEX IF NOT EXISTS idx_events_fulltext ON events USING GIN (
  to_tsvector('english', coalesce(title, '') || ' ' || coalesce(description, ''))
);

-- Partial index for soft-deleted events
CREATE INDEX IF NOT EXISTS idx_events_not_deleted ON events (id) WHERE deleted_at IS NULL;
