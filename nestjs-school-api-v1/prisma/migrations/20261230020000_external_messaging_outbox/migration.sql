-- External messaging: explicit not-configured outbox state, idempotency
-- uniqueness per school, and per-school reminder policy.
-- NOTE: prisma/schema.prisma is intentionally not edited in this change set
-- (it carries unrelated uncommitted work); sync the OutboxStatus enum and a
-- SchoolReminderSettings model into the schema when that file is free.

ALTER TYPE "OutboxStatus" ADD VALUE IF NOT EXISTS 'NotConfigured';

CREATE UNIQUE INDEX IF NOT EXISTS "uq_outbox_school_idempotency"
  ON "outbox_events" ("school_id", "idempotency_scope", "idempotency_key")
  WHERE "school_id" IS NOT NULL
    AND "idempotency_scope" IS NOT NULL
    AND "idempotency_key" IS NOT NULL;

CREATE TABLE IF NOT EXISTS "school_reminder_settings" (
  "school_id" UUID PRIMARY KEY REFERENCES "schools"("_id") ON DELETE CASCADE,
  "absence_enabled" BOOLEAN NOT NULL DEFAULT TRUE,
  "fee_enabled" BOOLEAN NOT NULL DEFAULT TRUE,
  "absence_time" VARCHAR(5) NOT NULL DEFAULT '08:30',
  "fee_time" VARCHAR(5) NOT NULL DEFAULT '09:00',
  "fee_days_before" INTEGER NOT NULL DEFAULT 3,
  "fee_days_after" INTEGER NOT NULL DEFAULT 1,
  "channels" TEXT[] NOT NULL DEFAULT ARRAY['whatsapp', 'sms', 'email'],
  "created_at" TIMESTAMP(6) NOT NULL DEFAULT NOW(),
  "updated_at" TIMESTAMP(6) NOT NULL DEFAULT NOW()
);
