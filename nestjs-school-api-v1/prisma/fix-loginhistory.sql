-- Fix LoginHistory.userId type mismatch
-- This column is TEXT but needs to be UUID to match Users._id

-- First, check if there's any data
SELECT COUNT(*) FROM "loginHistory";

-- If there's data, check if it's valid UUIDs
SELECT "userId" FROM "loginHistory" WHERE "userId" !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';

-- Convert the column type
ALTER TABLE "loginHistory" 
ALTER COLUMN "userId" TYPE uuid USING "userId"::uuid;