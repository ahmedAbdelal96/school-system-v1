-- Dated substitution layer over the weekly timetable (wave 0).
-- A teacher absence is covered by a row here for a day or a date range;
-- the weekly "timetables" row is never mutated, so the original session
-- stays visible to conflict checks and the original teacher is preserved.

-- The legacy substitution columns on "timetables" exist in the Prisma
-- schema but no earlier migration created them, so a fresh database
-- lacks them; add them idempotently before the repair below reads them.
ALTER TABLE "timetables" ADD COLUMN IF NOT EXISTS "status" VARCHAR(20) DEFAULT 'active';
ALTER TABLE "timetables" ADD COLUMN IF NOT EXISTS "originalTeacherId" UUID;
ALTER TABLE "timetables" ADD COLUMN IF NOT EXISTS "substitutionDate" DATE;
ALTER TABLE "timetables" ADD COLUMN IF NOT EXISTS "substitutionReason" VARCHAR(255);

-- CreateTable
CREATE TABLE "timetableSubstitutions" (
    "_id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "timetableId" UUID NOT NULL,
    "originalTeacherId" UUID,
    "substituteTeacherId" UUID NOT NULL,
    "startDate" DATE NOT NULL,
    "endDate" DATE NOT NULL,
    "status" VARCHAR(20) NOT NULL DEFAULT 'active',
    "reason" VARCHAR(255),
    "createdBy" UUID,
    "cancelledBy" UUID,
    "cancelledAt" TIMESTAMP(6),
    "cancelReason" VARCHAR(255),
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "timetableSubstitutions_pkey" PRIMARY KEY ("_id"),
    CONSTRAINT "chk_tt_subs_date_range" CHECK ("endDate" >= "startDate")
);

-- CreateIndex
CREATE INDEX "idx_tt_subs_school_dates" ON "timetableSubstitutions"("schoolId", "startDate", "endDate");

-- CreateIndex
CREATE INDEX "idx_tt_subs_timetable_dates" ON "timetableSubstitutions"("timetableId", "startDate", "endDate");

-- CreateIndex
CREATE INDEX "idx_tt_subs_substitute_dates" ON "timetableSubstitutions"("schoolId", "substituteTeacherId", "startDate", "endDate");

-- CreateIndex
CREATE INDEX "idx_tt_subs_school_status" ON "timetableSubstitutions"("schoolId", "status");

-- Backstop against duplicate active covers for the exact same range;
-- overlapping-range rejection is enforced in the service under a
-- per-school advisory lock.
CREATE UNIQUE INDEX "uq_tt_subs_active_exact_range"
    ON "timetableSubstitutions"("timetableId", "startDate", "endDate")
    WHERE "status" = 'active';

-- AddForeignKey
ALTER TABLE "timetableSubstitutions" ADD CONSTRAINT "timetableSubstitutions_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "timetableSubstitutions" ADD CONSTRAINT "timetableSubstitutions_timetableId_fkey" FOREIGN KEY ("timetableId") REFERENCES "timetables"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "timetableSubstitutions" ADD CONSTRAINT "timetableSubstitutions_originalTeacherId_fkey" FOREIGN KEY ("originalTeacherId") REFERENCES "users"("_id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "timetableSubstitutions" ADD CONSTRAINT "timetableSubstitutions_substituteTeacherId_fkey" FOREIGN KEY ("substituteTeacherId") REFERENCES "users"("_id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "timetableSubstitutions" ADD CONSTRAINT "timetableSubstitutions_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "users"("_id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "timetableSubstitutions" ADD CONSTRAINT "timetableSubstitutions_cancelledBy_fkey" FOREIGN KEY ("cancelledBy") REFERENCES "users"("_id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- Repair legacy rows where the old substitution mutated the weekly row
-- (status='substituted', teacherId overwritten): preserve the cover as a
-- dated substitution record, then restore the weekly row to its original
-- teacher and 'active' status so it re-enters conflict checks.
INSERT INTO "timetableSubstitutions" (
    "_id", "schoolId", "timetableId", "originalTeacherId",
    "substituteTeacherId", "startDate", "endDate", "status", "reason",
    "createdAt", "updatedAt"
)
SELECT
    gen_random_uuid(), "schoolId", "_id", "originalTeacherId",
    "teacherId", "substitutionDate", "substitutionDate", 'active',
    "substitutionReason", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "timetables"
WHERE "status" = 'substituted'
  AND "schoolId" IS NOT NULL
  AND "teacherId" IS NOT NULL
  AND "substitutionDate" IS NOT NULL
ON CONFLICT DO NOTHING;

UPDATE "timetables"
SET "status" = 'active',
    "teacherId" = COALESCE("originalTeacherId", "teacherId"),
    "originalTeacherId" = NULL,
    "substitutionDate" = NULL,
    "substitutionReason" = NULL,
    "updatedAt" = CURRENT_TIMESTAMP
WHERE "status" = 'substituted';
