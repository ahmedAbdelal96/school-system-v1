BEGIN;

-- Serialize the one-time backfill with student creation. Codes remain reserved
-- even after a student is deleted, and counters are independent per school.
LOCK TABLE "students" IN ACCESS EXCLUSIVE MODE;

CREATE TABLE "student_code_counters" (
  "schoolId" UUID PRIMARY KEY,
  "lastValue" BIGINT NOT NULL CHECK ("lastValue" >= 0)
);

ALTER TABLE "students" ADD COLUMN "studentCode" VARCHAR(80);

WITH numbered AS (
  SELECT "_id", ROW_NUMBER() OVER (PARTITION BY "schoolId" ORDER BY "createdAt", "_id") AS number
  FROM "students"
)
UPDATE "students" AS student
SET "studentCode" = 'ST-' || LPAD(numbered.number::text, GREATEST(6, LENGTH(numbered.number::text)), '0')
FROM numbered WHERE student."_id" = numbered."_id";

INSERT INTO "student_code_counters" ("schoolId", "lastValue")
SELECT "schoolId", COUNT(*) FROM "students" GROUP BY "schoolId";

ALTER TABLE "students" ALTER COLUMN "studentCode" SET NOT NULL;
CREATE UNIQUE INDEX "uq_students_school_student_code" ON "students" ("schoolId", "studentCode");

CREATE FUNCTION assign_student_code() RETURNS trigger AS $$
DECLARE code_number BIGINT;
BEGIN
  INSERT INTO "student_code_counters" ("schoolId", "lastValue") VALUES (NEW."schoolId", 1)
  ON CONFLICT ("schoolId") DO UPDATE
    SET "lastValue" = "student_code_counters"."lastValue" + 1
  RETURNING "lastValue" INTO code_number;
  NEW."studentCode" := 'ST-' || LPAD(code_number::text, GREATEST(6, LENGTH(code_number::text)), '0');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE FUNCTION protect_student_code() RETURNS trigger AS $$
BEGIN
  IF NEW."studentCode" IS DISTINCT FROM OLD."studentCode" THEN
    RAISE EXCEPTION 'Student code cannot be changed' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER student_code_before_insert BEFORE INSERT ON "students"
FOR EACH ROW EXECUTE FUNCTION assign_student_code();
CREATE TRIGGER student_code_before_update BEFORE UPDATE OF "studentCode" ON "students"
FOR EACH ROW EXECUTE FUNCTION protect_student_code();

COMMIT;
