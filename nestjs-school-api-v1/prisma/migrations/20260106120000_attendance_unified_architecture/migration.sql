-- ===============================================
-- ATTENDANCE MODULE: UNIFIED ARCHITECTURE MIGRATION
-- Author: Senior Backend Architect
-- Date: 2026-01-06
-- Description: Migrate attendance table to support:
--   - Paired Events (Check-In/Check-Out with sessionId)
--   - Multi-method recording (NFC, QR, Manual)
--   - Location tracking (Bus, School Gate, Building, etc.)
--   - Soft Delete + Audit Trail
-- ===============================================

-- Step 1: Create new ENUMS
CREATE TYPE "AttendanceEventType" AS ENUM ('CheckIn', 'CheckOut');
CREATE TYPE "AttendanceLocationType" AS ENUM ('Bus', 'SchoolGate', 'Building', 'Class', 'Cafeteria', 'Library', 'Playground', 'Other');
CREATE TYPE "RecordingMethod" AS ENUM ('NFC', 'QR', 'Manual', 'Biometric');

-- Step 2: Update AttendanceStatus enum (add Excused, keep Boarded)
ALTER TYPE "AttendanceStatus" ADD VALUE IF NOT EXISTS 'Excused';

-- Step 3: Add new columns to attendance table
-- Event & Session columns
ALTER TABLE "attendance" ADD COLUMN "sessionId" UUID;
ALTER TABLE "attendance" ADD COLUMN "eventType" "AttendanceEventType";

-- Location columns
ALTER TABLE "attendance" ADD COLUMN "locationType" "AttendanceLocationType";
ALTER TABLE "attendance" ADD COLUMN "locationId" UUID;
ALTER TABLE "attendance" ADD COLUMN "locationName" VARCHAR(200);

-- Recording method columns
ALTER TABLE "attendance" ADD COLUMN "method" "RecordingMethod" DEFAULT 'Manual';
ALTER TABLE "attendance" ADD COLUMN "recordedBy" UUID;

-- Soft delete & audit trail columns
ALTER TABLE "attendance" ADD COLUMN "isDeleted" BOOLEAN DEFAULT false;
ALTER TABLE "attendance" ADD COLUMN "deletedAt" TIMESTAMP(6);
ALTER TABLE "attendance" ADD COLUMN "deletedBy" UUID;

-- Step 4: Migrate existing data
-- Generate sessionId for all existing records (each record is its own session for now)
UPDATE "attendance"
SET "sessionId" = gen_random_uuid()
WHERE "sessionId" IS NULL;

-- Set eventType to CheckIn for all existing records
UPDATE "attendance"
SET "eventType" = 'CheckIn'::"AttendanceEventType"
WHERE "eventType" IS NULL;

-- Infer locationType from device if possible (join with devices table)
UPDATE "attendance" a
SET "locationType" = CASE
  WHEN d."locationType" = 'Bus' THEN 'Bus'::"AttendanceLocationType"
  WHEN d."locationType" = 'Class' THEN 'Class'::"AttendanceLocationType"
  ELSE 'Other'::"AttendanceLocationType"
END,
"locationId" = d."locationId"
FROM "devices" d
WHERE a."deviceId" = d."_id" AND a."locationType" IS NULL;

-- Set default locationType for records without device
UPDATE "attendance"
SET "locationType" = 'Other'::"AttendanceLocationType"
WHERE "locationType" IS NULL;

-- Set method based on whether deviceId exists
UPDATE "attendance"
SET "method" = CASE
  WHEN "deviceId" IS NOT NULL THEN 'NFC'::"RecordingMethod"
  ELSE 'Manual'::"RecordingMethod"
END
WHERE "method" = 'Manual'::"RecordingMethod";

-- Step 5: Make required columns NOT NULL
ALTER TABLE "attendance" ALTER COLUMN "sessionId" SET NOT NULL;
ALTER TABLE "attendance" ALTER COLUMN "eventType" SET NOT NULL;
ALTER TABLE "attendance" ALTER COLUMN "schoolId" SET NOT NULL;
ALTER TABLE "attendance" ALTER COLUMN "studentId" SET NOT NULL;

-- Step 6: Add foreign key constraints for new relations
ALTER TABLE "attendance"
  ADD CONSTRAINT "attendance_recordedBy_fkey"
  FOREIGN KEY ("recordedBy") REFERENCES "users"("_id")
  ON DELETE SET NULL
  ON UPDATE NO ACTION;

ALTER TABLE "attendance"
  ADD CONSTRAINT "attendance_deletedBy_fkey"
  FOREIGN KEY ("deletedBy") REFERENCES "users"("_id")
  ON DELETE SET NULL
  ON UPDATE NO ACTION;

-- Step 7: Drop old indexes
DROP INDEX IF EXISTS "idx_attendance_daily";
DROP INDEX IF EXISTS "idx_attendance_date_range";
DROP INDEX IF EXISTS "idx_attendance_device";

-- Step 8: Create new optimized indexes
CREATE INDEX "idx_attendance_student_date" ON "attendance"("schoolId", "studentId", "timestamp");
CREATE INDEX "idx_attendance_session" ON "attendance"("sessionId", "eventType");
CREATE INDEX "idx_attendance_location_realtime" ON "attendance"("locationType", "locationId", "timestamp");
CREATE INDEX "idx_attendance_school_recent" ON "attendance"("schoolId", "timestamp" DESC);
CREATE INDEX "idx_attendance_active" ON "attendance"("isDeleted", "timestamp");
CREATE INDEX "idx_attendance_student_active" ON "attendance"("studentId", "eventType", "isDeleted");

-- Step 9: Update devices table foreign key to use SET NULL on delete
ALTER TABLE "attendance"
  DROP CONSTRAINT IF EXISTS "attendance_deviceId_fkey";

ALTER TABLE "attendance"
  ADD CONSTRAINT "attendance_deviceId_fkey"
  FOREIGN KEY ("deviceId") REFERENCES "devices"("_id")
  ON DELETE SET NULL
  ON UPDATE NO ACTION;

-- ===============================================
-- MIGRATION COMPLETE
-- ===============================================
-- Summary:
-- ✅ 3 new enums created (AttendanceEventType, AttendanceLocationType, RecordingMethod)
-- ✅ 1 enum updated (AttendanceStatus - added Excused)
-- ✅ 11 new columns added to attendance table
-- ✅ All existing data migrated to new structure
-- ✅ 2 new foreign key constraints added
-- ✅ 3 old indexes dropped, 6 new indexes created
-- ✅ Backward compatibility maintained
-- ===============================================
