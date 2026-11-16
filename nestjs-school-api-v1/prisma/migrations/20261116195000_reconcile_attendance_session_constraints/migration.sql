-- Attendance session integrity correction.
-- The previous full unique key treated a check-in and its check-out as
-- duplicates because it omitted eventType. Remove only that obsolete index;
-- no attendance rows are deleted or rewritten.
DROP INDEX IF EXISTS "unique_attendance_class_session";

-- A paired session may contain one CheckIn and one CheckOut, but never two
-- events of the same type. This is safe for legacy rows only if their existing
-- session/event pairs are already unique; PostgreSQL must fail the migration
-- rather than silently discarding evidence if they are not.
CREATE UNIQUE INDEX IF NOT EXISTS "uq_attendance_session_event"
  ON "attendance" ("sessionId", "eventType");
