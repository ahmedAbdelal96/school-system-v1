-- Reconcile NFC identity tables required by the application and preserve existing cards.
ALTER TABLE "nfcTags"
  ADD COLUMN IF NOT EXISTS "previousStudentId" UUID,
  ADD COLUMN IF NOT EXISTS "assignedAt" TIMESTAMP(6),
  ADD COLUMN IF NOT EXISTS "activatedAt" TIMESTAMP(6),
  ADD COLUMN IF NOT EXISTS "deactivatedAt" TIMESTAMP(6),
  ADD COLUMN IF NOT EXISTS "brokenAt" TIMESTAMP(6),
  ADD COLUMN IF NOT EXISTS "lostAt" TIMESTAMP(6),
  ADD COLUMN IF NOT EXISTS "stolenAt" TIMESTAMP(6),
  ADD COLUMN IF NOT EXISTS "replacedAt" TIMESTAMP(6),
  ADD COLUMN IF NOT EXISTS "replacedByTagId" UUID;
CREATE UNIQUE INDEX IF NOT EXISTS "nfcTags_replacedByTagId_key" ON "nfcTags" ("replacedByTagId");
CREATE INDEX IF NOT EXISTS "idx_nfc_tags_school_status" ON "nfcTags" ("schoolId", "status");
CREATE INDEX IF NOT EXISTS "idx_nfc_tags_school_student_status" ON "nfcTags" ("schoolId", "studentId", "status");
CREATE INDEX IF NOT EXISTS "idx_nfc_tags_student" ON "nfcTags" ("studentId");
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'nfcTags_replacedByTagId_fkey' AND conrelid = '"nfcTags"'::regclass) THEN
    ALTER TABLE "nfcTags" ADD CONSTRAINT "nfcTags_replacedByTagId_fkey" FOREIGN KEY ("replacedByTagId") REFERENCES "nfcTags"("_id") ON DELETE SET NULL ON UPDATE NO ACTION;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'StudentCardLifecycleEventType') THEN
    CREATE TYPE "StudentCardLifecycleEventType" AS ENUM ('ISSUED','ASSIGNED','ACTIVATED','DEACTIVATED','LOST','STOLEN','BROKEN','REPLACED');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'NfcScanResolutionStatus') THEN
    CREATE TYPE "NfcScanResolutionStatus" AS ENUM ('RESOLVED','FAILED','IGNORED');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'CardUsageType') THEN
    CREATE TYPE "CardUsageType" AS ENUM ('GATE_ENTRY','GATE_EXIT','CAFETERIA_PURCHASE');
  END IF;
END $$;
CREATE TABLE IF NOT EXISTS "student_card_lifecycle_events" (
  "_id" UUID PRIMARY KEY, "schoolId" UUID NOT NULL, "studentId" UUID, "tagId" UUID NOT NULL,
  "previousTagId" UUID, "newTagId" UUID, "eventType" "StudentCardLifecycleEventType" NOT NULL,
  "eventAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP, "reason" TEXT, "metadata" JSONB,
  "createdBy" UUID, "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "idx_card_lifecycle_school_tag_event" ON "student_card_lifecycle_events" ("schoolId", "tagId", "eventAt");
CREATE INDEX IF NOT EXISTS "idx_card_lifecycle_school_student_event" ON "student_card_lifecycle_events" ("schoolId", "studentId", "eventAt");
CREATE INDEX IF NOT EXISTS "idx_card_lifecycle_school_type_event" ON "student_card_lifecycle_events" ("schoolId", "eventType", "eventAt");
CREATE INDEX IF NOT EXISTS "idx_card_lifecycle_school_created" ON "student_card_lifecycle_events" ("schoolId", "createdAt");
CREATE TABLE IF NOT EXISTS "nfc_scan_resolution_snapshots" (
  "_id" UUID PRIMARY KEY, "schoolId" UUID NOT NULL, "eventId" UUID NOT NULL, "deviceId" UUID NOT NULL,
  "tagId" UUID, "tagUid" VARCHAR(100) NOT NULL, "studentId" UUID, "status" "NfcScanResolutionStatus" NOT NULL,
  "resolvedAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP, "payloadSnapshot" JSONB NOT NULL,
  "resolutionSnapshot" JSONB, "tagSnapshot" JSONB, "studentSnapshot" JSONB, "errorReason" TEXT,
  "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "idx_nfc_scan_snapshot_school_event_resolved" ON "nfc_scan_resolution_snapshots" ("schoolId", "eventId", "resolvedAt");
CREATE INDEX IF NOT EXISTS "idx_nfc_scan_snapshot_school_device_resolved" ON "nfc_scan_resolution_snapshots" ("schoolId", "deviceId", "resolvedAt");
CREATE INDEX IF NOT EXISTS "idx_nfc_scan_snapshot_school_status_resolved" ON "nfc_scan_resolution_snapshots" ("schoolId", "status", "resolvedAt");
CREATE INDEX IF NOT EXISTS "idx_nfc_scan_snapshot_school_student_resolved" ON "nfc_scan_resolution_snapshots" ("schoolId", "studentId", "resolvedAt");
CREATE INDEX IF NOT EXISTS "idx_nfc_scan_snapshot_school_tag_resolved" ON "nfc_scan_resolution_snapshots" ("schoolId", "tagId", "resolvedAt");
CREATE TABLE IF NOT EXISTS "card_usage_logs" (
  "_id" UUID PRIMARY KEY, "schoolId" UUID NOT NULL, "eventId" UUID NOT NULL, "deviceId" UUID NOT NULL,
  "studentId" UUID NOT NULL, "tagId" UUID NOT NULL, "tagUid" VARCHAR(100) NOT NULL,
  "usageType" "CardUsageType" NOT NULL, "locationType" "AttendanceLocationType" NOT NULL, "locationId" UUID,
  "locationName" VARCHAR(255), "occurredAt" TIMESTAMP(6) NOT NULL, "relatedAttendanceId" UUID,
  "relatedOrderId" UUID, "payloadSnapshot" JSONB, "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS "card_usage_logs_eventId_key" ON "card_usage_logs" ("eventId");
CREATE INDEX IF NOT EXISTS "idx_card_usage_school_student_occurred" ON "card_usage_logs" ("schoolId", "studentId", "occurredAt");
CREATE INDEX IF NOT EXISTS "idx_card_usage_school_tag_occurred" ON "card_usage_logs" ("schoolId", "tagId", "occurredAt");
CREATE INDEX IF NOT EXISTS "idx_card_usage_school_device_occurred" ON "card_usage_logs" ("schoolId", "deviceId", "occurredAt");
CREATE INDEX IF NOT EXISTS "idx_card_usage_school_type_occurred" ON "card_usage_logs" ("schoolId", "usageType", "occurredAt");
CREATE INDEX IF NOT EXISTS "idx_card_usage_school_attendance" ON "card_usage_logs" ("schoolId", "relatedAttendanceId");
CREATE INDEX IF NOT EXISTS "idx_card_usage_school_order" ON "card_usage_logs" ("schoolId", "relatedOrderId");
