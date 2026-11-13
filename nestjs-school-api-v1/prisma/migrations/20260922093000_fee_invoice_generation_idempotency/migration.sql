ALTER TABLE "fee_invoices" ADD COLUMN "generationKey" VARCHAR(120);
CREATE UNIQUE INDEX "uniq_fee_invoice_generation_key" ON "fee_invoices" ("schoolId", "generationKey");
