ALTER TABLE "school_settings"
  ADD COLUMN IF NOT EXISTS "partnerSettlementPayableAccountCode" VARCHAR(50),
  ADD COLUMN IF NOT EXISTS "partnerSettlementPaymentAccountCode" VARCHAR(50);
