-- Complaints domain foundation.
-- Development precondition: the legacy complaint_box table must be empty.
-- This migration intentionally replaces the unused legacy model and does not
-- touch unrelated tables or data.

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM "complaint_box" LIMIT 1) THEN
    RAISE EXCEPTION 'Cannot replace complaint_box while it contains data';
  END IF;
END $$;

ALTER TABLE "complaint_box" DROP CONSTRAINT IF EXISTS "complaint_box_respondedBy_fkey";
ALTER TABLE "complaint_box" DROP CONSTRAINT IF EXISTS "complaint_box_schoolId_fkey";
ALTER TABLE "complaint_box" DROP CONSTRAINT IF EXISTS "complaint_box_studentId_fkey";
DROP TABLE "complaint_box";
DROP TYPE "ComplaintType";
DROP TYPE "ComplaintStatus";

CREATE TYPE "ComplaintStatus" AS ENUM ('SUBMITTED', 'UNDER_REVIEW', 'RESOLVED', 'REJECTED');
CREATE TYPE "ComplaintHistoryAction" AS ENUM ('CREATED', 'STARTED_REVIEW', 'RESOLVED', 'REJECTED');
CREATE TYPE "ComplaintAttachmentAccess" AS ENUM ('USER_VISIBLE', 'MANAGEMENT_ONLY');

CREATE TABLE "complaint_categories" (
  "_id" UUID NOT NULL,
  "schoolId" UUID,
  "name" VARCHAR(100) NOT NULL,
  "nameAr" VARCHAR(100) NOT NULL,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(6) NOT NULL,
  CONSTRAINT "complaint_categories_pkey" PRIMARY KEY ("_id")
);

CREATE TABLE "complaints" (
  "_id" UUID NOT NULL,
  "schoolId" UUID NOT NULL,
  "createdByUserId" UUID NOT NULL,
  "relatedStudentId" UUID,
  "categoryId" UUID NOT NULL,
  "subject" VARCHAR(255) NOT NULL,
  "description" TEXT NOT NULL,
  "status" "ComplaintStatus" NOT NULL DEFAULT 'SUBMITTED',
  "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(6) NOT NULL,
  CONSTRAINT "complaints_pkey" PRIMARY KEY ("_id")
);

CREATE TABLE "complaint_history" (
  "_id" UUID NOT NULL,
  "schoolId" UUID NOT NULL,
  "complaintId" UUID NOT NULL,
  "oldStatus" "ComplaintStatus",
  "newStatus" "ComplaintStatus" NOT NULL,
  "action" "ComplaintHistoryAction" NOT NULL,
  "reason" TEXT,
  "performedByUserId" UUID NOT NULL,
  "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "complaint_history_pkey" PRIMARY KEY ("_id")
);

CREATE TABLE "complaint_public_responses" (
  "_id" UUID NOT NULL,
  "schoolId" UUID NOT NULL,
  "complaintId" UUID NOT NULL,
  "response" TEXT NOT NULL,
  "createdByUserId" UUID NOT NULL,
  "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "complaint_public_responses_pkey" PRIMARY KEY ("_id")
);

CREATE TABLE "complaint_internal_notes" (
  "_id" UUID NOT NULL,
  "schoolId" UUID NOT NULL,
  "complaintId" UUID NOT NULL,
  "note" TEXT NOT NULL,
  "createdByUserId" UUID NOT NULL,
  "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "complaint_internal_notes_pkey" PRIMARY KEY ("_id")
);

CREATE TABLE "complaint_attachments" (
  "_id" UUID NOT NULL,
  "schoolId" UUID NOT NULL,
  "complaintId" UUID NOT NULL,
  "uploadId" UUID NOT NULL,
  "access" "ComplaintAttachmentAccess" NOT NULL DEFAULT 'USER_VISIBLE',
  "addedByUserId" UUID NOT NULL,
  "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "complaint_attachments_pkey" PRIMARY KEY ("_id")
);

CREATE UNIQUE INDEX "uq_complaint_categories_school_name"
  ON "complaint_categories"("schoolId", "name");
CREATE INDEX "idx_complaint_categories_scope_active"
  ON "complaint_categories"("schoolId", "isActive");
CREATE INDEX "idx_complaints_school_status_created"
  ON "complaints"("schoolId", "status", "createdAt" DESC);
CREATE INDEX "idx_complaints_creator_created"
  ON "complaints"("schoolId", "createdByUserId", "createdAt" DESC);
CREATE INDEX "idx_complaints_category_created"
  ON "complaints"("schoolId", "categoryId", "createdAt" DESC);
CREATE INDEX "idx_complaints_student_created"
  ON "complaints"("schoolId", "relatedStudentId", "createdAt" DESC);
CREATE INDEX "idx_complaint_history_timeline"
  ON "complaint_history"("schoolId", "complaintId", "createdAt" DESC);
CREATE INDEX "idx_complaint_history_actor"
  ON "complaint_history"("schoolId", "performedByUserId", "createdAt" DESC);
CREATE INDEX "idx_complaint_public_responses"
  ON "complaint_public_responses"("schoolId", "complaintId", "createdAt" DESC);
CREATE INDEX "idx_complaint_internal_notes"
  ON "complaint_internal_notes"("schoolId", "complaintId", "createdAt" DESC);
CREATE UNIQUE INDEX "uq_complaint_attachment_upload"
  ON "complaint_attachments"("complaintId", "uploadId");
CREATE INDEX "idx_complaint_attachments"
  ON "complaint_attachments"("schoolId", "complaintId", "createdAt" DESC);
CREATE INDEX "idx_complaint_attachments_upload"
  ON "complaint_attachments"("schoolId", "uploadId");

ALTER TABLE "complaint_categories"
  ADD CONSTRAINT "complaint_categories_schoolId_fkey"
  FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "complaints"
  ADD CONSTRAINT "complaints_schoolId_fkey"
  FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "complaints"
  ADD CONSTRAINT "complaints_createdByUserId_fkey"
  FOREIGN KEY ("createdByUserId") REFERENCES "users"("_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "complaints"
  ADD CONSTRAINT "complaints_relatedStudentId_fkey"
  FOREIGN KEY ("relatedStudentId") REFERENCES "students"("_id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "complaints"
  ADD CONSTRAINT "complaints_categoryId_fkey"
  FOREIGN KEY ("categoryId") REFERENCES "complaint_categories"("_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "complaint_history"
  ADD CONSTRAINT "complaint_history_schoolId_fkey"
  FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "complaint_history"
  ADD CONSTRAINT "complaint_history_complaintId_fkey"
  FOREIGN KEY ("complaintId") REFERENCES "complaints"("_id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "complaint_history"
  ADD CONSTRAINT "complaint_history_performedByUserId_fkey"
  FOREIGN KEY ("performedByUserId") REFERENCES "users"("_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "complaint_public_responses"
  ADD CONSTRAINT "complaint_public_responses_schoolId_fkey"
  FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "complaint_public_responses"
  ADD CONSTRAINT "complaint_public_responses_complaintId_fkey"
  FOREIGN KEY ("complaintId") REFERENCES "complaints"("_id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "complaint_public_responses"
  ADD CONSTRAINT "complaint_public_responses_createdByUserId_fkey"
  FOREIGN KEY ("createdByUserId") REFERENCES "users"("_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "complaint_internal_notes"
  ADD CONSTRAINT "complaint_internal_notes_schoolId_fkey"
  FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "complaint_internal_notes"
  ADD CONSTRAINT "complaint_internal_notes_complaintId_fkey"
  FOREIGN KEY ("complaintId") REFERENCES "complaints"("_id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "complaint_internal_notes"
  ADD CONSTRAINT "complaint_internal_notes_createdByUserId_fkey"
  FOREIGN KEY ("createdByUserId") REFERENCES "users"("_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "complaint_attachments"
  ADD CONSTRAINT "complaint_attachments_schoolId_fkey"
  FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "complaint_attachments"
  ADD CONSTRAINT "complaint_attachments_complaintId_fkey"
  FOREIGN KEY ("complaintId") REFERENCES "complaints"("_id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "complaint_attachments"
  ADD CONSTRAINT "complaint_attachments_uploadId_fkey"
  FOREIGN KEY ("uploadId") REFERENCES "uploads"("_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "complaint_attachments"
  ADD CONSTRAINT "complaint_attachments_addedByUserId_fkey"
  FOREIGN KEY ("addedByUserId") REFERENCES "users"("_id") ON DELETE RESTRICT ON UPDATE CASCADE;
