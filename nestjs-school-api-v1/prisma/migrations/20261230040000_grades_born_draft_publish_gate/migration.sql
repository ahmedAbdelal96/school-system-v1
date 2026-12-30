-- Grades are born draft; parents/students only see published grades.
-- New grades must not be born approved.
ALTER TABLE "grades" ALTER COLUMN "status" SET DEFAULT 'draft';

-- Publish audit trail (who published, and when).
ALTER TABLE "grades" ADD COLUMN "publishedBy" UUID;
ALTER TABLE "grades" ADD COLUMN "publishedAt" TIMESTAMP(6);

-- Grades approved before this gate were already visible to families and
-- already notified; preserve that visibility by treating them as published
-- instead of silently hiding a school's existing results.
UPDATE "grades"
SET "status" = 'published',
    "publishedAt" = COALESCE("approvedAt", "createdAt", NOW()),
    "publishedBy" = "approvedBy"
WHERE "status" = 'approved';
