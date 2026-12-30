-- Invoice numbers are a per-school daily sequence (INV-YYYYMMDD-000001).
-- The old global unique constraint made two schools generating invoices on
-- the same day collide. Uniqueness is now (schoolId, invoiceNumber), which
-- existing data already satisfies because it was globally unique.
ALTER TABLE "fee_invoices" DROP CONSTRAINT IF EXISTS "fee_invoices_invoiceNumber_key";
DROP INDEX IF EXISTS "fee_invoices_invoiceNumber_key";
CREATE UNIQUE INDEX IF NOT EXISTS "uniq_fee_invoices_school_number" ON "fee_invoices" ("schoolId", "invoiceNumber");
