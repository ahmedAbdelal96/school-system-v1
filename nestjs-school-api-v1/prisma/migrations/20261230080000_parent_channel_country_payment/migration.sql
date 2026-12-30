-- Parent channel + country payment channels.
ALTER TABLE "fee_payment_intents" ADD COLUMN IF NOT EXISTS "channel" VARCHAR(40);
ALTER TABLE "fee_payments" ADD COLUMN IF NOT EXISTS "channel" VARCHAR(40);
CREATE INDEX IF NOT EXISTS "idx_fee_payments_school_channel_date" ON "fee_payments" ("schoolId", "channel", "paymentDate" DESC);

CREATE TABLE IF NOT EXISTS "school_payment_settings" (
  "school_id" UUID PRIMARY KEY REFERENCES "schools"("_id") ON DELETE CASCADE,
  "enabled_channels" TEXT[] NOT NULL DEFAULT '{}',
  "updated_at" TIMESTAMP(6) NOT NULL DEFAULT NOW()
);

ALTER TABLE "school_reminder_settings" ADD COLUMN IF NOT EXISTS "result_enabled" BOOLEAN NOT NULL DEFAULT TRUE;
