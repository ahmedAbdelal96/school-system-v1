-- Phase 2 reliability foundation: idempotency keys + outbox events
-- Safe to run in environments where types/tables may already exist.

DO $$
BEGIN
  CREATE TYPE "IdempotencyStatus" AS ENUM ('Processing', 'Completed', 'Failed');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE TYPE "OutboxStatus" AS ENUM ('Pending', 'Processing', 'Completed', 'Failed', 'DeadLetter');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS idempotency_keys (
  _id UUID PRIMARY KEY,
  scope VARCHAR(100) NOT NULL,
  idempotency_key VARCHAR(255) NOT NULL,
  request_hash VARCHAR(64) NOT NULL,
  status "IdempotencyStatus" NOT NULL DEFAULT 'Processing',
  response_payload JSONB,
  response_hash VARCHAR(64),
  resource_type VARCHAR(100),
  resource_id VARCHAR(100),
  expires_at TIMESTAMP(6) NOT NULL,
  created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_idempotency_scope_key
  ON idempotency_keys(scope, idempotency_key);

CREATE INDEX IF NOT EXISTS idx_idempotency_expiry
  ON idempotency_keys(expires_at);

CREATE INDEX IF NOT EXISTS idx_idempotency_status_created
  ON idempotency_keys(status, created_at);

CREATE TABLE IF NOT EXISTS outbox_events (
  _id UUID PRIMARY KEY,
  aggregate_type VARCHAR(100) NOT NULL,
  aggregate_id VARCHAR(100),
  event_type VARCHAR(100) NOT NULL,
  payload JSONB NOT NULL,
  status "OutboxStatus" NOT NULL DEFAULT 'Pending',
  retry_count INTEGER NOT NULL DEFAULT 0,
  max_retries INTEGER NOT NULL DEFAULT 10,
  next_retry_at TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
  processed_at TIMESTAMP(6),
  last_error TEXT,
  school_id UUID,
  idempotency_scope VARCHAR(100),
  idempotency_key VARCHAR(255),
  created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_outbox_status_next_retry
  ON outbox_events(status, next_retry_at);

CREATE INDEX IF NOT EXISTS idx_outbox_aggregate
  ON outbox_events(aggregate_type, aggregate_id);

CREATE INDEX IF NOT EXISTS idx_outbox_event_type_created
  ON outbox_events(event_type, created_at);

CREATE INDEX IF NOT EXISTS idx_outbox_school_status
  ON outbox_events(school_id, status);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.table_constraints tc
    WHERE tc.constraint_name = 'fk_outbox_events_school'
      AND tc.table_name = 'outbox_events'
  ) THEN
    ALTER TABLE outbox_events
      ADD CONSTRAINT fk_outbox_events_school
      FOREIGN KEY (school_id)
      REFERENCES schools(_id)
      ON DELETE CASCADE;
  END IF;
END $$;
