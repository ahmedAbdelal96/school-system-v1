-- =====================================================
-- DATA CLEANUP SCRIPT
-- Run this BEFORE executing prisma migrate dev
-- =====================================================

-- This script fixes NULL values that violate new constraints
-- Created: October 19, 2025
-- Purpose: Prepare database for schema improvements migration

BEGIN;

-- =====================================================
-- ISSUE 1: gradeLevels.code has NULL values
-- =====================================================
-- Find the problematic records first
SELECT id, name, "nameAr", code, "schoolId" 
FROM "gradeLevels" 
WHERE code IS NULL;

-- Strategy: Generate a code based on the name or use a placeholder
-- Option A: Use name as code (if name exists)
UPDATE "gradeLevels"
SET code = COALESCE(
    -- Try to use the first word of the name
    LOWER(REGEXP_REPLACE(name, '[^a-zA-Z0-9]', '', 'g')),
    -- Fallback to grade-level-{id}
    'grade-level-' || id::text
)
WHERE code IS NULL;

-- Verify: Should return 0 rows
SELECT COUNT(*) as "NULL codes remaining" 
FROM "gradeLevels" 
WHERE code IS NULL;


-- =====================================================
-- ISSUE 2: students.gradeLevelId has NULL values
-- =====================================================
-- Find the problematic students first
SELECT id, name, "nameAr", "gradeLevelId", "schoolId" 
FROM students 
WHERE "gradeLevelId" IS NULL;

-- Strategy: We need to assign a default grade level
-- Option A: Create a "Not Assigned" grade level for each school
-- Option B: Assign to the first available grade level in their school
-- Option C: Delete these records if they're test data

-- Let's use Option B: Assign to first available grade level in their school
UPDATE students s
SET "gradeLevelId" = (
    SELECT gl.id 
    FROM "gradeLevels" gl 
    WHERE gl."schoolId" = s."schoolId" 
    ORDER BY gl."createdAt" ASC 
    LIMIT 1
)
WHERE "gradeLevelId" IS NULL
AND EXISTS (
    SELECT 1 FROM "gradeLevels" gl 
    WHERE gl."schoolId" = s."schoolId"
);

-- If there are still NULL values (no grade levels exist for that school),
-- create a default "Unassigned" grade level
INSERT INTO "gradeLevels" (id, code, name, "nameAr", "schoolId", "createdAt", "updatedAt")
SELECT 
    gen_random_uuid(),
    'unassigned',
    'Unassigned',
    'غير محدد',
    s."schoolId",
    NOW(),
    NOW()
FROM students s
WHERE s."gradeLevelId" IS NULL
AND NOT EXISTS (
    SELECT 1 FROM "gradeLevels" gl 
    WHERE gl."schoolId" = s."schoolId"
)
GROUP BY s."schoolId";

-- Now assign these students to the newly created "Unassigned" grade level
UPDATE students s
SET "gradeLevelId" = (
    SELECT gl.id 
    FROM "gradeLevels" gl 
    WHERE gl."schoolId" = s."schoolId" 
    AND gl.code = 'unassigned'
    LIMIT 1
)
WHERE "gradeLevelId" IS NULL;

-- Verify: Should return 0 rows
SELECT COUNT(*) as "NULL gradeLevelIds remaining" 
FROM students 
WHERE "gradeLevelId" IS NULL;


-- =====================================================
-- ADDITIONAL CHECKS (Recommended)
-- =====================================================

-- Check for other potential NULL issues that might cause problems

-- 1. Students without schoolId
SELECT COUNT(*) as "students_without_school" 
FROM students 
WHERE "schoolId" IS NULL;

-- 2. Students without userId
SELECT COUNT(*) as "students_without_user" 
FROM students 
WHERE "userId" IS NULL;

-- 3. Teachers without schoolId
SELECT COUNT(*) as "teachers_without_school" 
FROM teachers 
WHERE "schoolId" IS NULL;

-- 4. Teachers without userId
SELECT COUNT(*) as "teachers_without_user" 
FROM teachers 
WHERE "userId" IS NULL;

-- 5. Schools without type (needs to be set)
SELECT COUNT(*) as "schools_without_type" 
FROM schools 
WHERE type IS NULL;

-- If any of these return > 0, you should fix them before migrating!
-- See MIGRATION_GUIDE.md for solutions

COMMIT;

-- =====================================================
-- POST-CLEANUP VERIFICATION
-- =====================================================
-- Run these queries to confirm everything is fixed:

-- Should all return 0:
SELECT 
    (SELECT COUNT(*) FROM "gradeLevels" WHERE code IS NULL) as null_codes,
    (SELECT COUNT(*) FROM students WHERE "gradeLevelId" IS NULL) as null_grade_levels,
    (SELECT COUNT(*) FROM students WHERE "schoolId" IS NULL) as null_student_schools,
    (SELECT COUNT(*) FROM students WHERE "userId" IS NULL) as null_student_users;

-- =====================================================
-- ROLLBACK (if needed)
-- =====================================================
-- If something went wrong, you can rollback:
-- ROLLBACK;

-- =====================================================
-- NOTES
-- =====================================================
-- After running this script successfully:
-- 1. Verify all counts are 0
-- 2. Run: npx prisma migrate dev --name schema-improvements-v1
-- 3. If migration still fails, check for other NULL constraints
-- 4. You can also use --create-only flag to review SQL first
