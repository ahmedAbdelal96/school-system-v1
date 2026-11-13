-- Extend the relationship guard to every non-empty relationship type.
-- Existing duplicate records are preserved for explicit review; new duplicates
-- are rejected transactionally by the database trigger.
CREATE OR REPLACE FUNCTION enforce_singleton_student_guardian_relationship()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  normalized_relationship text;
BEGIN
  normalized_relationship := lower(trim(NEW."relationship"));

  IF normalized_relationship <> ''
     AND NEW."studentId" IS NOT NULL
     AND NEW."schoolId" IS NOT NULL THEN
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
