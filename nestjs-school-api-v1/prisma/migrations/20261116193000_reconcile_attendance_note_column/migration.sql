-- Compatibility forward-fix for the nullable Attendance note field already
-- declared by Prisma and consumed by the current repository/entity layer.
ALTER TABLE "attendance"
  ADD COLUMN IF NOT EXISTS "note" TEXT;
