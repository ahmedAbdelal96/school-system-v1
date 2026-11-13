ALTER TABLE "fee_invoices" ADD COLUMN "currency" VARCHAR(3);
ALTER TABLE "fee_payments" ADD COLUMN "currency" VARCHAR(3);
ALTER TABLE "fee_payment_allocations" ADD COLUMN "currency" VARCHAR(3);
ALTER TABLE "fee_adjustments" ADD COLUMN "currency" VARCHAR(3);
ALTER TABLE "fee_payment_reversals" ADD COLUMN "currency" VARCHAR(3);
