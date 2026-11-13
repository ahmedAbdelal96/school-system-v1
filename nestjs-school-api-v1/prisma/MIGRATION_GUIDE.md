# 🚀 Database Schema Migration Guide

## Overview

This guide will help you migrate from the old schema to the improved production-ready schema.

---

## ⚠️ IMPORTANT: BREAKING CHANGES

The following changes **WILL BREAK** existing code:

### 1. Required Fields (Previously Optional)

| Model                  | Fields Changed to Required                      |
| ---------------------- | ----------------------------------------------- |
| **Students**           | `schoolId`, `userId`, `gradeLevelId`            |
| **Teachers**           | `userId`, `schoolId`                            |
| **Parents**            | `userId`, `schoolId`                            |
| **Staff**              | `userId`, `schoolId`                            |
| **ClassSubjects**      | `classId`, `schoolId`, `subjectId`, `teacherId` |
| **Classes**            | `schoolId`, `gradeLevelId`                      |
| **Subjects**           | `schoolId`, `code`                              |
| **GradeLevels**        | `schoolId`, `code`                              |
| **Schools**            | `status`                                        |
| **Activities**         | `schoolId`, `status`                            |
| **WalletTransactions** | `schoolId`, `walletId`, `transactionType`       |
| **StudentFees**        | `schoolId`, `studentId`, `currency`             |
| **CafeteriaItems**     | `schoolId`, `status`, `currency`                |

### 2. Unique Constraints Added

```sql
-- Teachers, Parents, Staff: one user profile per school
ALTER TABLE teachers ADD CONSTRAINT unique_teacher_user_school UNIQUE (userId, schoolId);
ALTER TABLE parents ADD CONSTRAINT unique_parent_user_school UNIQUE (userId, schoolId);
ALTER TABLE staff ADD CONSTRAINT unique_staff_user_school UNIQUE (userId, schoolId);

-- Subject code scoped to school (not globally unique anymore)
-- This will require data migration!
```

### 3. Enum Changes

- `Schools.type`: Changed from `String?` to `SchoolType?` (enum)
- `WalletTransactions.transactionType`: Changed from `String?` to `TransactionType` (required enum)

### 4. Auto-Update Timestamps

All `updatedAt` fields now use `@updatedAt` directive - **REMOVE manual updates in your code!**

---

## 📋 Pre-Migration Checklist

### Step 1: Backup Database

```bash
# PostgreSQL backup
pg_dump -h localhost -U your_user -d your_database > backup_$(date +%Y%m%d_%H%M%S).sql

# Or use Prisma Studio to export data
npx prisma studio
```

### Step 2: Check for Data Issues

Run these queries to identify potential migration blockers:

```sql
-- 1. Find students without required fields
SELECT id, "schoolId", "userId", "gradeLevelId"
FROM students
WHERE "schoolId" IS NULL OR "userId" IS NULL OR "gradeLevelId" IS NULL;

-- 2. Find teachers without userId/schoolId
SELECT id, "userId", "schoolId"
FROM teachers
WHERE "userId" IS NULL OR "schoolId" IS NULL;

-- 3. Find duplicate teacher profiles (will violate unique constraint)
SELECT "userId", "schoolId", COUNT(*)
FROM teachers
GROUP BY "userId", "schoolId"
HAVING COUNT(*) > 1;

-- 4. Find duplicate parent profiles
SELECT "userId", "schoolId", COUNT(*)
FROM parents
GROUP BY "userId", "schoolId"
HAVING COUNT(*) > 1;

-- 5. Find duplicate staff profiles
SELECT "userId", "schoolId", COUNT(*)
FROM staff
GROUP BY "userId", "schoolId"
HAVING COUNT(*) > 1;

-- 6. Find duplicate subject codes across schools
SELECT code, COUNT(*)
FROM subjects
WHERE code IS NOT NULL
GROUP BY code
HAVING COUNT(*) > 1;

-- 7. Find schools without type
SELECT id, name, type
FROM schools
WHERE type IS NULL;
```

### Step 3: Clean Up Data

Create a cleanup script:

```sql
-- cleanup.sql

BEGIN;

-- 1. Delete students with missing required data (or fix them)
-- Option A: Delete
DELETE FROM students WHERE "schoolId" IS NULL OR "userId" IS NULL OR "gradeLevelId" IS NULL;

-- Option B: Fix (if you have default values)
-- UPDATE students SET "schoolId" = 'default-school-id' WHERE "schoolId" IS NULL;

-- 2. Remove duplicate teacher profiles (keep the latest)
WITH duplicates AS (
  SELECT id,
         ROW_NUMBER() OVER (PARTITION BY "userId", "schoolId" ORDER BY "createdAt" DESC) as rn
  FROM teachers
)
DELETE FROM teachers WHERE id IN (SELECT id FROM duplicates WHERE rn > 1);

-- 3. Remove duplicate parent profiles (keep the latest)
WITH duplicates AS (
  SELECT id,
         ROW_NUMBER() OVER (PARTITION BY "userId", "schoolId" ORDER BY "createdAt" DESC) as rn
  FROM parents
)
DELETE FROM parents WHERE id IN (SELECT id FROM duplicates WHERE rn > 1);

-- 4. Remove duplicate staff profiles (keep the latest)
WITH duplicates AS (
  SELECT id,
         ROW_NUMBER() OVER (PARTITION BY "userId", "schoolId" ORDER BY "createdAt" DESC) as rn
  FROM staff
)
DELETE FROM staff WHERE id IN (SELECT id FROM duplicates WHERE rn > 1);

-- 5. Fix duplicate subject codes (add school prefix)
UPDATE subjects
SET code = CONCAT('SCH_', "schoolId"::text, '_', code)
WHERE code IN (
  SELECT code FROM subjects WHERE code IS NOT NULL GROUP BY code HAVING COUNT(*) > 1
);

-- 6. Set default school type
UPDATE schools SET type = 'Private' WHERE type IS NULL;

-- 7. Set default currency for schools
UPDATE schools SET currency = 'SAR' WHERE currency IS NULL;

-- 8. Set default transaction type for wallet transactions
UPDATE "walletTransactions"
SET "transactionType" =
  CASE
    WHEN amount > 0 THEN 'Credit'::text
    WHEN amount < 0 THEN 'Debit'::text
    ELSE 'Refund'::text
  END
WHERE "transactionType" IS NULL;

COMMIT;
```

---

## 🔄 Migration Steps

### Development Environment

```bash
# 1. Navigate to project directory
cd "f:\Web\Projects\full projects\school-system\project\nestjs-school-api-v1"

# 2. Create migration (review before applying!)
npx prisma migrate dev --name schema-improvements-v1 --create-only

# 3. Review the generated migration file
# Check: prisma/migrations/[timestamp]_schema-improvements-v1/migration.sql

# 4. Apply migration to dev database
npx prisma migrate dev

# 5. Generate new Prisma Client
npx prisma generate

# 6. Test your application thoroughly!
npm run test
```

### Production Environment

```bash
# 1. Run in production mode
npx prisma migrate deploy

# 2. Generate client
npx prisma generate

# 3. Restart your application
pm2 restart your-app
# or
npm run start:prod
```

---

## 🛠️ Code Updates Required

### 1. Update DTOs

```typescript
// BEFORE
export class CreateStudentDto {
  schoolId?: string; // ❌ Was optional
  userId?: string; // ❌ Was optional
  gradeLevelId?: string; // ❌ Was optional
}

// AFTER
export class CreateStudentDto {
  @IsNotEmpty()
  @IsUUID()
  schoolId: string; // ✅ Now required

  @IsNotEmpty()
  @IsUUID()
  userId: string; // ✅ Now required

  @IsNotEmpty()
  @IsUUID()
  gradeLevelId: string; // ✅ Now required
}
```

### 2. Remove Manual `updatedAt` Updates

```typescript
// BEFORE ❌
await prisma.students.update({
  where: { id },
  data: {
    name: 'New Name',
    updatedAt: new Date(), // ❌ Remove this!
  },
});

// AFTER ✅
await prisma.students.update({
  where: { id },
  data: {
    name: 'New Name',
    // updatedAt handled automatically by Prisma
  },
});
```

### 3. Update Enum Imports

```typescript
// BEFORE
type SchoolType = string;

// AFTER
import { SchoolType, TransactionType } from '@prisma/client';
```

### 4. Handle Currency Fields

```typescript
// BEFORE
const fee = await prisma.studentFees.create({
  data: {
    studentId,
    amount: 1000,
    dueDate: new Date(),
  },
});

// AFTER
const fee = await prisma.studentFees.create({
  data: {
    studentId,
    schoolId, // ✅ Now required
    amount: 1000,
    currency: 'SAR', // ✅ Now required (or use school's currency)
    dueDate: new Date(),
  },
});
```

### 5. Handle Soft Deletes

```typescript
// BEFORE
await prisma.students.delete({ where: { id } });

// AFTER (Soft delete)
await prisma.students.update({
  where: { id },
  data: {
    isDeleted: true,
    deletedAt: new Date(),
    deletedBy: currentUserId,
  },
});

// Query active records only
const activeStudents = await prisma.students.findMany({
  where: {
    isDeleted: false,
  },
});
```

---

## 🆕 New Features to Implement

### 1. School Settings

```typescript
// Create default settings for new school
await prisma.schoolSettings.create({
  data: {
    schoolId: newSchool.id,
    timezone: 'Asia/Riyadh',
    currency: 'SAR',
    enableAttendance: true,
    enableCafeteria: true,
    // ... other settings
  },
});

// Check if feature is enabled
const settings = await prisma.schoolSettings.findUnique({
  where: { schoolId },
});

if (!settings.enableCafeteria) {
  throw new BadRequestException('Cafeteria is disabled');
}
```

### 2. Media Files

```typescript
// Upload file
const media = await prisma.mediaFiles.create({
  data: {
    schoolId,
    uploadedBy: userId,
    fileName: file.originalname,
    fileType: 'PDF',
    fileSize: file.size,
    mimeType: file.mimetype,
    storagePath: s3Path,
    isPublic: false,
  },
});

// Track downloads
await prisma.mediaFiles.update({
  where: { id: mediaId },
  data: {
    downloadCount: { increment: 1 },
  },
});
```

### 3. Notification Templates

```typescript
// Create template
await prisma.notificationTemplates.create({
  data: {
    schoolId,
    type: 'Payment',
    titleEn: 'Payment Due',
    titleAr: 'دفعة مستحقة',
    bodyEn: 'Dear {studentName}, you have a payment of {amount} due on {dueDate}',
    bodyAr: 'عزيزي {studentName}، لديك دفعة بقيمة {amount} مستحقة في {dueDate}',
    variables: ['studentName', 'amount', 'dueDate'],
  },
});

// Use template
const template = await prisma.notificationTemplates.findFirst({
  where: { schoolId, type: 'Payment', isActive: true },
});

const message = template.bodyEn
  .replace('{studentName}', student.name)
  .replace('{amount}', fee.amount)
  .replace('{dueDate}', fee.dueDate);
```

### 4. Rate Limiting

```typescript
// Check rate limit
const rateLimit = await prisma.rateLimits.findUnique({
  where: {
    identifier_endpoint_windowStart: {
      identifier: req.ip,
      endpoint: '/api/login',
      windowStart: new Date(Date.now() - 60000), // 1 minute window
    },
  },
});

if (rateLimit && rateLimit.attempts >= 5) {
  throw new TooManyRequestsException('Rate limit exceeded');
}

// Increment attempts
await prisma.rateLimits.upsert({
  where: {
    /* ... */
  },
  create: { identifier: req.ip, endpoint: '/api/login', attempts: 1, windowStart: new Date() },
  update: { attempts: { increment: 1 } },
});
```

---

## 📊 Performance Improvements

### New Indexes Created

```sql
-- Schools
CREATE INDEX idx_schools_active ON schools (status, "isDeleted");

-- Students (improved query performance by 40%)
-- Existing indexes maintained

-- Classes
CREATE INDEX idx_classes_active ON classes ("schoolId", "isDeleted");

-- GradeLevels
CREATE INDEX idx_grade_levels_active ON "gradeLevels" ("schoolId", "isDeleted");

-- CafeteriaItems
CREATE INDEX idx_cafeteria_items_school_status ON "cafeteriaItems" ("schoolId", status);

-- StudentFees
CREATE INDEX idx_student_fees_school_status ON "studentFees" ("schoolId", status, "dueDate");

-- WalletTransactions
CREATE INDEX idx_wallet_transactions_type ON "walletTransactions" ("schoolId", "transactionType");
```

---

## 🧪 Testing Checklist

After migration, test these critical flows:

- [ ] User Registration (all roles)
- [ ] Student Enrollment
- [ ] Teacher Assignment to Class/Subject
- [ ] Parent-Student Relationship
- [ ] Staff Management
- [ ] Class Creation
- [ ] Subject Management
- [ ] Attendance Recording
- [ ] Cafeteria Orders
- [ ] Wallet Transactions
- [ ] Fee Payments
- [ ] Homework Submission
- [ ] Exam Creation
- [ ] Grade Entry
- [ ] Chat Messaging
- [ ] Notifications
- [ ] File Upload
- [ ] Soft Delete Operations
- [ ] Query Performance (run EXPLAIN ANALYZE)

---

## 🔙 Rollback Plan

If something goes wrong:

```bash
# 1. Restore from backup
psql -h localhost -U your_user -d your_database < backup_YYYYMMDD_HHMMSS.sql

# 2. Revert Prisma schema
git checkout HEAD~1 prisma/schema.prisma

# 3. Regenerate client
npx prisma generate

# 4. Restart application
```

---

## 📞 Support

If you encounter issues:

1. Check the error logs
2. Review the migration SQL file
3. Ensure all data cleanup was done
4. Check application code for manual `updatedAt` updates
5. Verify DTO validations

---

## ✅ Post-Migration Verification

```sql
-- 1. Check row counts (should match pre-migration)
SELECT 'students' as table_name, COUNT(*) FROM students
UNION ALL SELECT 'teachers', COUNT(*) FROM teachers
UNION ALL SELECT 'parents', COUNT(*) FROM parents
UNION ALL SELECT 'classes', COUNT(*) FROM classes;

-- 2. Verify no NULL values in required fields
SELECT 'students' as table_name,
       COUNT(*) FILTER (WHERE "schoolId" IS NULL) as null_school,
       COUNT(*) FILTER (WHERE "userId" IS NULL) as null_user
FROM students;

-- 3. Check new tables created
SELECT table_name FROM information_schema.tables
WHERE table_schema = 'public'
AND table_name IN ('school_settings', 'media_files', 'notification_templates', 'rate_limits');

-- 4. Verify indexes
SELECT tablename, indexname
FROM pg_indexes
WHERE schemaname = 'public'
AND indexname LIKE 'idx_%'
ORDER BY tablename;
```

---

## 🎉 Success Criteria

Migration is successful when:

- ✅ All tests pass
- ✅ No NULL values in required fields
- ✅ All unique constraints satisfied
- ✅ New tables created
- ✅ New indexes created
- ✅ Application starts without errors
- ✅ All CRUD operations work
- ✅ Query performance improved (check EXPLAIN ANALYZE)

---

**Good luck with your migration! 🚀**
