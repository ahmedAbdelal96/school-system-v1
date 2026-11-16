-- Compatibility forward-fix for databases where the Attendance source-event
-- column was present in Prisma but absent from the applied migration chain.
-- No existing attendance row is rewritten.
ALTER TABLE "attendance"
  ADD COLUMN IF NOT EXISTS "sourceDeviceEventId" UUID;

CREATE UNIQUE INDEX IF NOT EXISTS "uniq_attendance_source_device_event"
  ON "attendance" ("schoolId", "sourceDeviceEventId");

CREATE INDEX IF NOT EXISTS "idx_attendance_school_source_device_event"
  ON "attendance" ("schoolId", "sourceDeviceEventId");
