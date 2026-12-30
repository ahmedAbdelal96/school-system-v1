-- Platform selling & operations: subscription plans, one current
-- subscription per school, append-only subscription history, and a
-- school stamp on audit logs (backfilled from the actor's school and
-- from details.schoolId where present).

CREATE TYPE "SubscriptionStatus" AS ENUM ('Trial', 'Active', 'Cancelled');

CREATE TABLE "subscription_plans" (
    "_id" UUID NOT NULL,
    "code" VARCHAR(50) NOT NULL,
    "nameAr" VARCHAR(120) NOT NULL,
    "nameEn" VARCHAR(120),
    "descriptionAr" TEXT,
    "maxStudents" INTEGER,
    "maxUsers" INTEGER,
    "maxMessagesMonthly" INTEGER,
    "modules" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "priceMonthly" DECIMAL(12,2),
    "priceYearly" DECIMAL(12,2),
    "currency" VARCHAR(3) NOT NULL DEFAULT 'EGP',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "subscription_plans_pkey" PRIMARY KEY ("_id")
);

CREATE UNIQUE INDEX "subscription_plans_code_key" ON "subscription_plans"("code");

CREATE TABLE "school_subscriptions" (
    "_id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "planId" UUID NOT NULL,
    "status" "SubscriptionStatus" NOT NULL DEFAULT 'Trial',
    "trialEndsAt" TIMESTAMP(6),
    "currentPeriodStart" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "currentPeriodEnd" TIMESTAMP(6) NOT NULL,
    "graceDays" INTEGER NOT NULL DEFAULT 14,
    "notes" TEXT,
    "createdBy" UUID,
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "school_subscriptions_pkey" PRIMARY KEY ("_id")
);

CREATE UNIQUE INDEX "school_subscriptions_schoolId_key" ON "school_subscriptions"("schoolId");
CREATE INDEX "idx_school_subscriptions_status_end" ON "school_subscriptions"("status", "currentPeriodEnd");

ALTER TABLE "school_subscriptions"
    ADD CONSTRAINT "school_subscriptions_schoolId_fkey"
    FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "school_subscriptions"
    ADD CONSTRAINT "school_subscriptions_planId_fkey"
    FOREIGN KEY ("planId") REFERENCES "subscription_plans"("_id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "subscription_events" (
    "_id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "subscriptionId" UUID,
    "action" VARCHAR(60) NOT NULL,
    "details" JSONB,
    "actorUserId" UUID,
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "subscription_events_pkey" PRIMARY KEY ("_id")
);

CREATE INDEX "idx_subscription_events_school_date" ON "subscription_events"("schoolId", "createdAt" DESC);

-- School-level audit trail.
ALTER TABLE "auditLogs" ADD COLUMN "schoolId" UUID;

UPDATE "auditLogs" a
SET "schoolId" = u."schoolId"
FROM "users" u
WHERE a."userId" = u."_id" AND a."schoolId" IS NULL AND u."schoolId" IS NOT NULL;

UPDATE "auditLogs"
SET "schoolId" = (details->>'schoolId')::uuid
WHERE "schoolId" IS NULL
  AND details->>'schoolId' ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
  AND EXISTS (SELECT 1 FROM "schools" s WHERE s."_id" = (details->>'schoolId')::uuid);

CREATE INDEX "idx_audit_school_date" ON "auditLogs"("schoolId", "createdAt" DESC);
CREATE INDEX "idx_audit_school_category_date" ON "auditLogs"("schoolId", "category", "createdAt" DESC);
