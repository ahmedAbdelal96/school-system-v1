-- Preserve missing historical currency as an explicit, school-scoped resolution.
-- No legacy finance rows are rewritten by this migration.
CREATE TABLE "finance_currency_resolutions" (
    "_id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "entityType" VARCHAR(50) NOT NULL,
    "entityId" UUID NOT NULL,
    "previousCurrency" VARCHAR(3),
    "resolvedCurrency" VARCHAR(3) NOT NULL,
    "resolutionType" VARCHAR(30) NOT NULL,
    "reason" VARCHAR(1000) NOT NULL,
    "evidence" JSONB,
    "createdBy" UUID,
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "finance_currency_resolutions_pkey" PRIMARY KEY ("_id")
);

CREATE UNIQUE INDEX "uniq_finance_currency_resolution_entity"
ON "finance_currency_resolutions" ("schoolId", "entityType", "entityId");

CREATE INDEX "idx_finance_currency_resolution_scope"
ON "finance_currency_resolutions" ("schoolId", "entityType", "resolvedCurrency");

ALTER TABLE "finance_currency_resolutions"
ADD CONSTRAINT "finance_currency_resolutions_schoolId_fkey"
FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE CASCADE;
