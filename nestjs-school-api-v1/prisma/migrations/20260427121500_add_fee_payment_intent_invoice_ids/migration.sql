ALTER TABLE "fee_payment_intents"
ADD COLUMN IF NOT EXISTS "invoiceIds" JSONB,
ADD COLUMN IF NOT EXISTS "confirmedPaymentIds" JSONB;
