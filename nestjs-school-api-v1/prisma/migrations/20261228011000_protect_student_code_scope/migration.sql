-- A student identity is tied to its school. A transfer must create an identity
-- in the destination school rather than moving a reserved code between scopes.
CREATE OR REPLACE FUNCTION protect_student_code() RETURNS trigger AS $$
BEGIN
  IF NEW."studentCode" IS DISTINCT FROM OLD."studentCode"
     OR NEW."schoolId" IS DISTINCT FROM OLD."schoolId" THEN
    RAISE EXCEPTION 'Student code and school cannot be changed' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER student_code_before_update ON "students";
CREATE TRIGGER student_code_before_update BEFORE UPDATE OF "studentCode", "schoolId" ON "students"
FOR EACH ROW EXECUTE FUNCTION protect_student_code();
