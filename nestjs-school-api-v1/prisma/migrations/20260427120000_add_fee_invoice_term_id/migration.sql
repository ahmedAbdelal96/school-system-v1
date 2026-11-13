-- Add term support to fee invoices so billing can be organized by academic term.
ALTER TABLE "fee_invoices"
ADD COLUMN IF NOT EXISTS "termId" UUID;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'fee_invoices_termId_fkey'
  ) THEN
    ALTER TABLE "fee_invoices"
    ADD CONSTRAINT "fee_invoices_termId_fkey"
    FOREIGN KEY ("termId") REFERENCES "academicTerms"("_id")
    ON DELETE SET NULL
    ON UPDATE NO ACTION;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "idx_fee_invoices_term" ON "fee_invoices"("schoolId", "termId");
