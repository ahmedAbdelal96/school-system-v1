-- Fix 1: gradeLevels.code NULL values
UPDATE "gradeLevels"
SET code = CASE 
    WHEN name IS NOT NULL THEN LOWER(REGEXP_REPLACE(name, '[^a-zA-Z0-9]', '', 'g'))
    ELSE 'grade-' || "_id"::text
END
WHERE code IS NULL;

-- Fix 2: students.gradeLevelId NULL values
UPDATE students s
SET "gradeLevelId" = (
    SELECT gl."_id" 
    FROM "gradeLevels" gl 
    WHERE gl."schoolId" = s."schoolId" 
    ORDER BY gl."createdAt" ASC 
    LIMIT 1
)
WHERE "gradeLevelId" IS NULL;
