-- Finance mode is explicit per school. BillingOnly preserves the current
-- development behavior; FullAccounting is enforced by finance mutations.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'FinanceOperatingMode') THEN
    CREATE TYPE "FinanceOperatingMode" AS ENUM ('BillingOnly', 'FullAccounting');
  END IF;
END $$;

ALTER TABLE "school_settings"
  ADD COLUMN IF NOT EXISTS "financeMode" "FinanceOperatingMode" NOT NULL DEFAULT 'BillingOnly';
