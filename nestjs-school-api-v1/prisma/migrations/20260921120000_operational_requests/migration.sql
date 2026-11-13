-- Operational requests: parent absence/early leave and staff leave/general requests.
-- Additive migration only. Existing rows retain their current values.

CREATE TYPE "StaffRequestType" AS ENUM ('LEAVE', 'GENERAL_REQUEST');

ALTER TYPE "LeaveStatus" ADD VALUE IF NOT EXISTS 'Cancelled';

ALTER TABLE "absence_requests"
  ADD COLUMN "requestedLeaveTime" TIME(0),
  ADD COLUMN "note" TEXT,
  ADD COLUMN "pickupDetails" TEXT,
  ADD COLUMN "academicYearId" UUID,
  ADD COLUMN "gradeLevelId" UUID,
  ADD COLUMN "classId" UUID,
  ADD COLUMN "idempotencyKey" VARCHAR(120);

ALTER TABLE "leaves"
  ADD COLUMN "requestType" "StaffRequestType" NOT NULL DEFAULT 'LEAVE',
  ADD COLUMN "details" TEXT,
  ADD COLUMN "submittedAt" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN "idempotencyKey" VARCHAR(120),
  ADD COLUMN "reviewedBy" UUID,
  ADD COLUMN "reviewedAt" TIMESTAMP(6),
  ADD COLUMN "reviewNotes" TEXT,
  ADD COLUMN "cancelledAt" TIMESTAMP(6),
  ADD COLUMN "cancelledBy" UUID;

CREATE TABLE "absence_request_attachments" (
  "_id" UUID NOT NULL,
  "schoolId" UUID NOT NULL,
  "requestId" UUID NOT NULL,
  "uploadId" UUID NOT NULL,
  "addedByUserId" UUID NOT NULL,
  "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "absence_request_attachments_pkey" PRIMARY KEY ("_id")
);

CREATE TABLE "staff_request_attachments" (
  "_id" UUID NOT NULL,
  "schoolId" UUID NOT NULL,
  "requestId" UUID NOT NULL,
  "uploadId" UUID NOT NULL,
  "addedByUserId" UUID NOT NULL,
  "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "staff_request_attachments_pkey" PRIMARY KEY ("_id")
);

CREATE INDEX "idx_absence_academic_context" ON "absence_requests"("schoolId", "academicYearId", "gradeLevelId");
CREATE INDEX "idx_absence_request_attachments" ON "absence_request_attachments"("schoolId", "requestId");
CREATE UNIQUE INDEX "uq_absence_request_attachment_upload" ON "absence_request_attachments"("requestId", "uploadId");
CREATE INDEX "idx_staff_requests_queue" ON "leaves"("schoolId", "requestType", "status", "createdAt");
CREATE INDEX "idx_staff_request_attachments" ON "staff_request_attachments"("schoolId", "requestId");
CREATE UNIQUE INDEX "uq_staff_request_attachment_upload" ON "staff_request_attachments"("requestId", "uploadId");
CREATE UNIQUE INDEX "uq_absence_request_idempotency" ON "absence_requests"("schoolId", "parentId", "idempotencyKey") WHERE "idempotencyKey" IS NOT NULL;
CREATE UNIQUE INDEX "uq_staff_request_idempotency" ON "leaves"("schoolId", "userId", "idempotencyKey") WHERE "idempotencyKey" IS NOT NULL;

ALTER TABLE "absence_request_attachments"
  ADD CONSTRAINT "absence_request_attachments_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "absence_request_attachments_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "absence_requests"("_id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "absence_request_attachments_uploadId_fkey" FOREIGN KEY ("uploadId") REFERENCES "uploads"("_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "absence_request_attachments_addedByUserId_fkey" FOREIGN KEY ("addedByUserId") REFERENCES "users"("_id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "staff_request_attachments"
  ADD CONSTRAINT "staff_request_attachments_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "staff_request_attachments_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "leaves"("_id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "staff_request_attachments_uploadId_fkey" FOREIGN KEY ("uploadId") REFERENCES "uploads"("_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "staff_request_attachments_addedByUserId_fkey" FOREIGN KEY ("addedByUserId") REFERENCES "users"("_id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "leaves"
  ADD CONSTRAINT "leaves_reviewedBy_fkey" FOREIGN KEY ("reviewedBy") REFERENCES "users"("_id") ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "leaves_cancelledBy_fkey" FOREIGN KEY ("cancelledBy") REFERENCES "users"("_id") ON DELETE SET NULL ON UPDATE CASCADE;
