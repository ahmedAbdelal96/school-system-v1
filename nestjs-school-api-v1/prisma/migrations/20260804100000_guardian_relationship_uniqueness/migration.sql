-- Prevent concurrent creation of duplicate biological guardian roles for a student.
-- Existing duplicate data is intentionally not deleted by this migration; it must be
-- reviewed and cleaned up separately. New writes are rejected at the database layer.
CREATE OR REPLACE FUNCTION enforce_singleton_student_guardian_relationship()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  normalized_relationship text;
BEGIN
  normalized_relationship := lower(trim(NEW."relationship"));

  IF normalized_relationship IN ('father', 'mother', 'grandfather', 'grandmother')
     AND NEW."studentId" IS NOT NULL
     AND NEW."schoolId" IS NOT NULL THEN
    -- Serialize writes for the same student/school/role before checking existing rows.
    PERFORM pg_advisory_xact_lock(
      hashtextextended(
        NEW."studentId"::text || ':' || NEW."schoolId"::text || ':' || normalized_relationship,
        0
      )
    );

    IF EXISTS (
      SELECT 1
      FROM "parentStudents" existing
      WHERE existing."studentId" = NEW."studentId"
        AND existing."schoolId" = NEW."schoolId"
        AND existing."id" <> NEW."id"
        AND lower(trim(existing."relationship")) = normalized_relationship
    ) THEN
      RAISE EXCEPTION 'Student already has a % guardian', normalized_relationship
        USING ERRCODE = '23505';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_singleton_student_guardian_relationship ON "parentStudents";

CREATE TRIGGER trg_singleton_student_guardian_relationship
BEFORE INSERT OR UPDATE OF "studentId", "schoolId", "relationship"
ON "parentStudents"
FOR EACH ROW
EXECUTE FUNCTION enforce_singleton_student_guardian_relationship();
