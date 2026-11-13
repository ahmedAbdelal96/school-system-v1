-- Add direct school ownership to relation-scoped interaction tables

ALTER TABLE "public"."classAttendance" ADD COLUMN IF NOT EXISTS "schoolId" UUID;
ALTER TABLE "public"."announcement_comments" ADD COLUMN IF NOT EXISTS "schoolId" UUID;
ALTER TABLE "public"."announcement_reactions" ADD COLUMN IF NOT EXISTS "schoolId" UUID;
ALTER TABLE "public"."announcement_read_status" ADD COLUMN IF NOT EXISTS "schoolId" UUID;
ALTER TABLE "public"."announcement_attachments" ADD COLUMN IF NOT EXISTS "schoolId" UUID;
ALTER TABLE "public"."event_comments" ADD COLUMN IF NOT EXISTS "schoolId" UUID;
ALTER TABLE "public"."event_reactions" ADD COLUMN IF NOT EXISTS "schoolId" UUID;
ALTER TABLE "public"."event_rsvps" ADD COLUMN IF NOT EXISTS "schoolId" UUID;
ALTER TABLE "public"."event_attendees" ADD COLUMN IF NOT EXISTS "schoolId" UUID;
ALTER TABLE "public"."event_photos" ADD COLUMN IF NOT EXISTS "schoolId" UUID;

-- Backfill from direct parent entities
UPDATE "public"."classAttendance" ca
SET "schoolId" = COALESCE(
  (SELECT t."schoolId" FROM "public"."timetables" t WHERE t."_id" = ca."timetableId"),
  (SELECT s."schoolId" FROM "public"."students" s WHERE s."_id" = ca."studentId")
)
WHERE ca."schoolId" IS NULL;

UPDATE "public"."announcement_comments" ac
SET "schoolId" = a."schoolId"
FROM "public"."announcements" a
WHERE ac."announcementId" = a."_id"
  AND ac."schoolId" IS NULL;

UPDATE "public"."announcement_reactions" ar
SET "schoolId" = a."schoolId"
FROM "public"."announcements" a
WHERE ar."announcementId" = a."_id"
  AND ar."schoolId" IS NULL;

UPDATE "public"."announcement_read_status" ars
SET "schoolId" = a."schoolId"
FROM "public"."announcements" a
WHERE ars."announcementId" = a."_id"
  AND ars."schoolId" IS NULL;

UPDATE "public"."announcement_attachments" aa
SET "schoolId" = a."schoolId"
FROM "public"."announcements" a
WHERE aa."announcementId" = a."_id"
  AND aa."schoolId" IS NULL;

UPDATE "public"."event_comments" ec
SET "schoolId" = e."schoolId"
FROM "public"."events" e
WHERE ec."eventId" = e."_id"
  AND ec."schoolId" IS NULL;

UPDATE "public"."event_reactions" er
SET "schoolId" = e."schoolId"
FROM "public"."events" e
WHERE er."eventId" = e."_id"
  AND er."schoolId" IS NULL;

UPDATE "public"."event_rsvps" er
SET "schoolId" = e."schoolId"
FROM "public"."events" e
WHERE er."eventId" = e."_id"
  AND er."schoolId" IS NULL;

UPDATE "public"."event_attendees" ea
SET "schoolId" = e."schoolId"
FROM "public"."events" e
WHERE ea."eventId" = e."_id"
  AND ea."schoolId" IS NULL;

UPDATE "public"."event_photos" ep
SET "schoolId" = e."schoolId"
FROM "public"."events" e
WHERE ep."eventId" = e."_id"
  AND ep."schoolId" IS NULL;

-- Backfill existing nullable link-table school ids where possible
UPDATE "public"."parentStudents" ps
SET "schoolId" = COALESCE(
  (SELECT s."schoolId" FROM "public"."students" s WHERE s."_id" = ps."studentId"),
  (SELECT p."schoolId" FROM "public"."parents" p WHERE p."_id" = ps."parentId")
)
WHERE ps."schoolId" IS NULL;

-- Indexes
CREATE INDEX IF NOT EXISTS "idx_class_attendance_school_date" ON "public"."classAttendance" ("schoolId", "date");
CREATE INDEX IF NOT EXISTS "idx_ann_comments_school_announcement" ON "public"."announcement_comments" ("schoolId", "announcementId", "commentStatus", "createdAt" DESC);
CREATE INDEX IF NOT EXISTS "idx_ann_reactions_school_announcement" ON "public"."announcement_reactions" ("schoolId", "announcementId");
CREATE INDEX IF NOT EXISTS "idx_ann_read_school_user" ON "public"."announcement_read_status" ("schoolId", "userId");
CREATE INDEX IF NOT EXISTS "idx_ann_attachments_school_announcement" ON "public"."announcement_attachments" ("schoolId", "announcementId");
CREATE INDEX IF NOT EXISTS "idx_event_comments_school_event" ON "public"."event_comments" ("schoolId", "eventId", "commentStatus", "createdAt" DESC);
CREATE INDEX IF NOT EXISTS "idx_event_reactions_school_event" ON "public"."event_reactions" ("schoolId", "eventId");
CREATE INDEX IF NOT EXISTS "idx_event_rsvps_school_event_status" ON "public"."event_rsvps" ("schoolId", "eventId", "rsvpStatus");
CREATE INDEX IF NOT EXISTS "idx_event_attendees_school_event" ON "public"."event_attendees" ("schoolId", "eventId");
CREATE INDEX IF NOT EXISTS "idx_event_photos_school_event" ON "public"."event_photos" ("schoolId", "eventId", "isApproved", "order");
CREATE INDEX IF NOT EXISTS "idx_parent_students_school_parent" ON "public"."parentStudents" ("schoolId", "parentId");
CREATE INDEX IF NOT EXISTS "idx_parent_students_school_student" ON "public"."parentStudents" ("schoolId", "studentId");

-- Foreign keys
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'classAttendance_schoolId_fkey') THEN
    ALTER TABLE "public"."classAttendance"
      ADD CONSTRAINT "classAttendance_schoolId_fkey"
      FOREIGN KEY ("schoolId") REFERENCES "public"."schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'announcement_comments_schoolId_fkey') THEN
    ALTER TABLE "public"."announcement_comments"
      ADD CONSTRAINT "announcement_comments_schoolId_fkey"
      FOREIGN KEY ("schoolId") REFERENCES "public"."schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'announcement_reactions_schoolId_fkey') THEN
    ALTER TABLE "public"."announcement_reactions"
      ADD CONSTRAINT "announcement_reactions_schoolId_fkey"
      FOREIGN KEY ("schoolId") REFERENCES "public"."schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'announcement_read_status_schoolId_fkey') THEN
    ALTER TABLE "public"."announcement_read_status"
      ADD CONSTRAINT "announcement_read_status_schoolId_fkey"
      FOREIGN KEY ("schoolId") REFERENCES "public"."schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'announcement_attachments_schoolId_fkey') THEN
    ALTER TABLE "public"."announcement_attachments"
      ADD CONSTRAINT "announcement_attachments_schoolId_fkey"
      FOREIGN KEY ("schoolId") REFERENCES "public"."schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'event_comments_schoolId_fkey') THEN
    ALTER TABLE "public"."event_comments"
      ADD CONSTRAINT "event_comments_schoolId_fkey"
      FOREIGN KEY ("schoolId") REFERENCES "public"."schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'event_reactions_schoolId_fkey') THEN
    ALTER TABLE "public"."event_reactions"
      ADD CONSTRAINT "event_reactions_schoolId_fkey"
      FOREIGN KEY ("schoolId") REFERENCES "public"."schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'event_rsvps_schoolId_fkey') THEN
    ALTER TABLE "public"."event_rsvps"
      ADD CONSTRAINT "event_rsvps_schoolId_fkey"
      FOREIGN KEY ("schoolId") REFERENCES "public"."schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'event_attendees_schoolId_fkey') THEN
    ALTER TABLE "public"."event_attendees"
      ADD CONSTRAINT "event_attendees_schoolId_fkey"
      FOREIGN KEY ("schoolId") REFERENCES "public"."schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'event_photos_schoolId_fkey') THEN
    ALTER TABLE "public"."event_photos"
      ADD CONSTRAINT "event_photos_schoolId_fkey"
      FOREIGN KEY ("schoolId") REFERENCES "public"."schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;
  END IF;
END $$;
