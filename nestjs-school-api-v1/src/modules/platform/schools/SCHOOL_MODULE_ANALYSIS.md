# 🔍 School Module Analysis - Post Migration

**Date:** October 19, 2025  
**Status:** ⚠️ **NEEDS UPDATES**

---

## 📊 Summary

The School module is **partially compatible** with the new database schema. Several new fields and features need to be added to take full advantage of the improvements.

---

## ✅ What's Working

### 1. Core Fields (Already Implemented)

- ✅ `id`, `name`, `nameAr`
- ✅ `address`, `phone`, `email`, `website`
- ✅ `status` (using SchoolStatus enum)
- ✅ `createdAt`, `updatedAt`
- ✅ Basic CRUD operations
- ✅ Pagination and filtering
- ✅ Statistics endpoint

### 2. Good Practices Already In Place

- ✅ Using DTOs for validation
- ✅ Entity classes for API responses
- ✅ Proper error handling
- ✅ Logging
- ✅ Swagger documentation

---

## ⚠️ What Needs Updating

### 1. Missing New Required Fields

#### In Database Schema:

```typescript
// NEW fields added in migration:
type: SchoolType; // ⚠️ Now an ENUM (was string)
countryCode: string; // ⚠️ NEW - Country code for phone
currency: string; // ⚠️ NEW - Default "SAR"
isDeleted: boolean; // ⚠️ NEW - Soft delete flag
deletedAt: DateTime; // ⚠️ NEW - Soft delete timestamp
deletedBy: string; // ⚠️ NEW - Who deleted it
```

#### Current Implementation Issues:

**Problem 1: `type` field**

- ❌ DTOs use `string` type
- ✅ Should use `SchoolType` enum

**Problem 2: Missing `currency` field**

- ❌ Not in DTOs
- ❌ Not in Entity
- ❌ Not in service logic

**Problem 3: Missing `countryCode` field**

- ❌ Not in DTOs
- ❌ Not in Entity
- ❌ Not validated

**Problem 4: Soft Delete Not Implemented**

- ❌ `remove()` method sets status to Inactive (old approach)
- ✅ Should set `isDeleted = true` (new approach)
- ❌ Queries don't filter out deleted records

**Problem 5: Missing `establishedDate` field**

- ❌ Defined in DTO but not in database schema
- ❌ Will cause errors when creating schools

---

## 🔧 Required Changes

### Priority 1: Critical Fixes (Must Do)

#### 1. Update DTOs to use SchoolType Enum

**File:** `create-school.dto.ts`

```typescript
import { SchoolType } from '@prisma/client'; // ✅ Import enum

@ApiPropertyOptional({
  description: 'School type',
  enum: SchoolType, // ✅ Use enum
  example: SchoolType.Private,
})
@IsOptional()
@IsEnum(SchoolType) // ✅ Validate enum
type?: SchoolType; // ✅ Type as enum
```

#### 2. Add Currency Field

**File:** `create-school.dto.ts`

```typescript
@ApiPropertyOptional({
  description: 'Currency code (ISO 4217)',
  example: 'SAR',
  default: 'SAR',
  maxLength: 3,
})
@IsOptional()
@IsString()
@Length(3, 3)
@Matches(/^[A-Z]{3}$/, { message: 'Currency must be a 3-letter ISO code' })
currency?: string;
```

#### 3. Add Country Code Field

**File:** `create-school.dto.ts`

```typescript
@ApiPropertyOptional({
  description: 'Country code for phone number',
  example: '+966',
  maxLength: 5,
})
@IsOptional()
@IsString()
@MaxLength(5)
@Matches(/^\+?\d{1,4}$/, { message: 'Invalid country code' })
countryCode?: string;
```

#### 4. Remove `establishedDate` Field

**File:** `create-school.dto.ts`

```typescript
// ❌ REMOVE THIS - Not in database schema:
@ApiPropertyOptional({
  description: 'Establishment date',
  example: '2010-09-01',
})
@IsOptional()
@IsDateString()
establishedDate?: string;
```

#### 5. Update Entity

**File:** `school.entity.ts`

```typescript
import { SchoolType } from '@prisma/client'; // ✅ Add import

@ApiPropertyOptional({
  description: 'School type',
  enum: SchoolType, // ✅ Use enum
  example: SchoolType.Private,
})
type?: SchoolType | null; // ✅ Type as enum

@ApiPropertyOptional({
  description: 'Currency code',
  example: 'SAR',
})
currency?: string | null;

@ApiPropertyOptional({
  description: 'Country code',
  example: '+966',
})
countryCode?: string | null;

@ApiProperty({
  description: 'Soft delete flag',
  example: false,
})
isDeleted: boolean;

@ApiPropertyOptional({
  description: 'Deletion timestamp',
  example: '2024-01-01T00:00:00.000Z',
})
deletedAt?: Date | null;

@ApiPropertyOptional({
  description: 'ID of user who deleted this school',
  example: '123e4567-e89b-12d3-a456-426614174000',
})
deletedBy?: string | null;
```

#### 6. Implement Soft Delete

**File:** `schools.service.ts`

```typescript
// ❌ OLD WAY (remove this):
async remove(id: string): Promise<{ message: string }> {
  await this.prisma.schools.update({
    where: { id },
    data: { status: SchoolStatus.Inactive },
  });
}

// ✅ NEW WAY (use this):
async remove(id: string, deletedBy: string): Promise<{ message: string }> {
  this.logger.log(`Soft deleting school: ${id}`);

  await this.findOne(id);

  await this.prisma.schools.update({
    where: { id },
    data: {
      isDeleted: true,
      deletedAt: new Date(),
      deletedBy,
    },
  });

  this.logger.log(`School soft deleted successfully: ${id}`);
  return { message: 'School deleted successfully' };
}
```

#### 7. Filter Deleted Records

**File:** `schools.service.ts`

```typescript
// ✅ ADD to all query methods:
const where: Prisma.SchoolsWhereInput = {
  isDeleted: false, // ✅ Filter out deleted records
  // ... other conditions
};
```

---

### Priority 2: Recommended Improvements

#### 8. Add Hard Delete Method (Admin Only)

```typescript
/**
 * Permanently delete a school (Admin only)
 */
async hardDelete(id: string): Promise<{ message: string }> {
  this.logger.log(`Hard deleting school: ${id}`);

  await this.findOne(id);

  await this.prisma.schools.delete({
    where: { id },
  });

  this.logger.log(`School permanently deleted: ${id}`);
  return { message: 'School permanently deleted' };
}
```

#### 9. Add Restore Method

```typescript
/**
 * Restore a soft-deleted school
 */
async restore(id: string): Promise<SchoolEntity> {
  this.logger.log(`Restoring school: ${id}`);

  const school = await this.prisma.schools.findUnique({
    where: { id },
  });

  if (!school) {
    throw new NotFoundException(`School with ID ${id} not found`);
  }

  if (!school.isDeleted) {
    throw new ConflictException('School is not deleted');
  }

  const restored = await this.prisma.schools.update({
    where: { id },
    data: {
      isDeleted: false,
      deletedAt: null,
      deletedBy: null,
    },
  });

  this.logger.log(`School restored successfully: ${id}`);
  return new SchoolEntity(restored);
}
```

#### 10. Add Currency Validation Service

```typescript
/**
 * Validate currency code
 */
private async validateCurrency(currency: string): Promise<boolean> {
  const validCurrencies = ['SAR', 'USD', 'EUR', 'GBP', 'AED', 'EGP'];
  return validCurrencies.includes(currency);
}
```

#### 11. Update Statistics to Exclude Deleted

```typescript
async getStats(id: string) {
  const [studentsCount, teachersCount, classesCount, usersCount] = await Promise.all([
    this.prisma.students.count({
      where: {
        schoolId: id,
        isDeleted: false, // ✅ Add this
      }
    }),
    this.prisma.teachers.count({
      where: {
        schoolId: id,
        isDeleted: false, // ✅ Add this
      }
    }),
    // ... same for others
  ]);
}
```

---

### Priority 3: Optional Enhancements

#### 12. Add School Settings Integration

The migration added a `SchoolSettings` model. Consider adding:

```typescript
/**
 * Get school settings
 */
async getSettings(id: string) {
  const settings = await this.prisma.schoolSettings.findUnique({
    where: { schoolId: id },
  });

  if (!settings) {
    // Create default settings
    return await this.createDefaultSettings(id);
  }

  return settings;
}
```

#### 13. Add Media Files Support

```typescript
/**
 * Get school media files (logos, documents, etc.)
 */
async getMediaFiles(id: string) {
  return await this.prisma.mediaFiles.findMany({
    where: {
      schoolId: id,
      isDeleted: false,
    },
    orderBy: { createdAt: 'desc' },
  });
}
```

---

## 📋 Implementation Checklist

### Must-Have (Do First)

- [ ] Import and use `SchoolType` enum in DTOs
- [ ] Add `currency` field to DTOs and Entity
- [ ] Add `countryCode` field to DTOs and Entity
- [ ] Remove `establishedDate` field from DTO
- [ ] Update Entity with new fields (`isDeleted`, `deletedAt`, `deletedBy`)
- [ ] Implement soft delete in `remove()` method
- [ ] Add `isDeleted: false` filter to all queries
- [ ] Update statistics to exclude deleted records

### Should-Have (Do Soon)

- [ ] Add `restore()` method for soft-deleted schools
- [ ] Add `hardDelete()` method (admin only)
- [ ] Update controller to pass `userId` to delete method
- [ ] Add currency validation
- [ ] Update tests for new fields

### Nice-to-Have (Do Later)

- [ ] Integrate with SchoolSettings model
- [ ] Add media files support
- [ ] Add audit logging for sensitive operations
- [ ] Add bulk operations (bulk delete, bulk restore)

---

## 🧪 Testing Checklist

After making changes, test:

- [ ] Create school with new fields (type, currency, countryCode)
- [ ] Create school without optional fields (should use defaults)
- [ ] Update school with new fields
- [ ] Soft delete school (check isDeleted = true)
- [ ] Query schools (deleted ones should not appear)
- [ ] Restore deleted school
- [ ] Get school statistics (should exclude deleted)
- [ ] Validate enum values (SchoolType)
- [ ] Validate currency format (3 letters)
- [ ] Validate country code format

---

## ⚠️ Breaking Changes

### For API Consumers

1. **`type` field now returns enum instead of string**
   - Before: `"Private"` (any string)
   - After: `"Private"` (must be valid SchoolType)

2. **`remove()` endpoint behavior changed**
   - Before: Sets status to Inactive
   - After: Soft deletes (isDeleted = true)

3. **New required fields in response**
   - `currency` - Always present (default: "SAR")
   - `isDeleted` - Always present
   - `countryCode` - May be null

### Migration Guide for Frontend

```typescript
// OLD
interface School {
  type?: string; // any string
}

// NEW
enum SchoolType {
  Public = 'Public',
  Private = 'Private',
  International = 'International',
  Charter = 'Charter',
}

interface School {
  type?: SchoolType; // enum only
  currency: string;
  countryCode?: string;
  isDeleted: boolean;
  deletedAt?: Date;
  deletedBy?: string;
}
```

---

## 📊 Impact Assessment

| Area           | Impact | Effort | Priority    |
| -------------- | ------ | ------ | ----------- |
| **DTOs**       | High   | Low    | 🔴 Critical |
| **Entity**     | High   | Low    | 🔴 Critical |
| **Service**    | High   | Medium | 🔴 Critical |
| **Controller** | Low    | Low    | 🟡 Medium   |
| **Tests**      | Medium | Medium | 🟡 Medium   |
| **Frontend**   | Medium | Medium | 🟡 Medium   |

---

## 🚀 Quick Fix Commands

```bash
# 1. Regenerate Prisma Client (if not done)
npx prisma generate

# 2. Run tests to identify issues
npm run test

# 3. Check for type errors
npm run build

# 4. Update swagger documentation
npm run start:dev
# Visit: http://localhost:3000/api
```

---

## 📝 Recommended Implementation Order

1. **Phase 1: Fix Breaking Issues** (30 min)
   - Update imports to use SchoolType enum
   - Add new fields to DTOs
   - Add new fields to Entity
   - Remove establishedDate field

2. **Phase 2: Implement Soft Delete** (45 min)
   - Update remove() method
   - Add isDeleted filter to queries
   - Add restore() method
   - Update statistics

3. **Phase 3: Testing** (30 min)
   - Update unit tests
   - Update integration tests
   - Manual testing

4. **Phase 4: Documentation** (15 min)
   - Update API documentation
   - Update README if needed
   - Notify frontend team

**Total Estimated Time: ~2 hours**

---

## 🎯 Success Criteria

The module is fully updated when:

✅ All DTOs use correct types (enums vs strings)  
✅ All new database fields are represented  
✅ Soft delete is implemented and tested  
✅ All queries filter out deleted records  
✅ Tests pass with new schema  
✅ No TypeScript compilation errors  
✅ Swagger docs are accurate  
✅ Frontend team is notified of changes

---

**Status:** ⚠️ Ready for updates  
**Next Action:** Implement Phase 1 changes
