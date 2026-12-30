-- Suppliers as a school-scoped entity + purchase line items
-- (quantity x unit price, server-computed totals). Existing purchases
-- keep their free-text supplierName snapshot and are linked to a
-- supplier row created from that name, per school.

CREATE TABLE "finance_suppliers" (
    "_id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "normalizedName" VARCHAR(255) NOT NULL,
    "phone" VARCHAR(30),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdBy" UUID,
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "finance_suppliers_pkey" PRIMARY KEY ("_id")
);

CREATE UNIQUE INDEX "uniq_finance_suppliers_school_name"
    ON "finance_suppliers"("schoolId", "normalizedName");
CREATE INDEX "idx_finance_suppliers_school_active_name"
    ON "finance_suppliers"("schoolId", "isActive", "name");

ALTER TABLE "finance_purchases" ADD COLUMN "supplierId" UUID;

INSERT INTO "finance_suppliers" ("_id", "schoolId", "name", "normalizedName", "updatedAt")
SELECT gen_random_uuid(), "schoolId", MIN(TRIM("supplierName")),
       LOWER(REGEXP_REPLACE(TRIM("supplierName"), '\s+', ' ', 'g')), CURRENT_TIMESTAMP
FROM "finance_purchases"
WHERE TRIM("supplierName") <> ''
GROUP BY "schoolId", LOWER(REGEXP_REPLACE(TRIM("supplierName"), '\s+', ' ', 'g'));

UPDATE "finance_purchases" p
SET "supplierId" = s."_id"
FROM "finance_suppliers" s
WHERE s."schoolId" = p."schoolId"
  AND s."normalizedName" = LOWER(REGEXP_REPLACE(TRIM(p."supplierName"), '\s+', ' ', 'g'));

CREATE INDEX "idx_finance_purchases_school_supplier"
    ON "finance_purchases"("schoolId", "supplierId", "date" DESC);

ALTER TABLE "finance_purchases" ADD CONSTRAINT "finance_purchases_supplierId_fkey"
    FOREIGN KEY ("supplierId") REFERENCES "finance_suppliers"("_id")
    ON DELETE SET NULL ON UPDATE NO ACTION;

CREATE TABLE "finance_purchase_items" (
    "_id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "purchaseId" UUID NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "quantity" DECIMAL(12,3) NOT NULL,
    "unitPrice" DECIMAL(12,2) NOT NULL,
    "lineTotal" DECIMAL(12,2) NOT NULL,
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "finance_purchase_items_pkey" PRIMARY KEY ("_id")
);

CREATE INDEX "idx_finance_purchase_items_school_purchase"
    ON "finance_purchase_items"("schoolId", "purchaseId");

ALTER TABLE "finance_purchase_items" ADD CONSTRAINT "finance_purchase_items_purchaseId_fkey"
    FOREIGN KEY ("purchaseId") REFERENCES "finance_purchases"("_id")
    ON DELETE CASCADE ON UPDATE NO ACTION;
