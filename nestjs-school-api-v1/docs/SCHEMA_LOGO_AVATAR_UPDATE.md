# Schema Updates - Logo & Avatar Fields

## 📝 Changes Made

### **1. Schools Table - Added Logo & Website**

**Fields Added:**

```prisma
model Schools {
  // ... existing fields
  website   String? @db.VarChar(255)  // School website URL
  logo      String? @db.VarChar(500)  // School logo URL
  // ... rest of fields
}
```

**Purpose:**

- Store school logo URL directly in the Schools table
- Store school website URL
- Simplifies logo retrieval (no need for uploads join)
- Better performance for frequent logo access

---

### **2. Users Table - Renamed image to avatar**

**Before:**

```prisma
image String?
```

**After:**

```prisma
avatar String? @db.VarChar(500)  // User avatar/profile picture URL
```

**Purpose:**

- More semantic field name (`avatar` is clearer than `image`)
- Consistent with industry standards
- Proper VARCHAR length for URL storage

---

## 🔄 Migration Required

To apply these changes to your database, run:

```bash
cd nestjs-school-api-v1
npx prisma migrate dev --name add_logo_avatar_fields
npx prisma generate
```

This will:

1. ✅ Add `website` and `logo` columns to `schools` table
2. ✅ Rename `image` column to `avatar` in `users` table with proper type
3. ✅ Regenerate Prisma Client with new fields

---

## 📊 Database Impact

### **Schools Table**

```sql
ALTER TABLE schools
ADD COLUMN website VARCHAR(255),
ADD COLUMN logo VARCHAR(500);
```

### **Users Table**

```sql
ALTER TABLE users
RENAME COLUMN image TO avatar;

ALTER TABLE users
ALTER COLUMN avatar TYPE VARCHAR(500);
```

---

## 🔧 Code Updates Required

### **1. Schools Service**

**Before:**

```typescript
// Logo was stored in uploads relation
// Required complex joins
```

**After:**

```typescript
// Logo stored directly
const school = await this.prisma.schools.create({
  data: {
    name: 'School Name',
    logo: logoUrl, // ✅ Direct field
    website: 'https://school.com',
  },
});
```

### **2. Schools Controller - createWithLogo**

**Before:**

```typescript
// Passed logo to create method
return await this.schoolsService.create({
  ...createSchoolDto,
  logo: logoUrl, // ❌ Field didn't exist
});
```

**After:**

```typescript
// Create school first
const school = await this.schoolsService.create(createSchoolDto);

// Upload logo and update school
if (logo) {
  const uploadResult = await this.uploadsService.uploadFile(...);
  await this.schoolsService.update(school.id, {
    logo: uploadResult.url  // ✅ Now works
  });
}
```

### **3. Users Service**

**Before:**

```typescript
user.image = avatarUrl; // Old field name
```

**After:**

```typescript
user.avatar = avatarUrl; // ✅ New field name
```

---

## ✅ Benefits

### **Performance**

- ✅ No joins needed to get school logo
- ✅ Faster queries (direct field access)
- ✅ Reduced database load

### **Simplicity**

- ✅ Easier to understand (logo is a school property)
- ✅ Simpler queries
- ✅ Less code complexity

### **Flexibility**

- ✅ Still can use uploads table for additional files
- ✅ Logo field is independent
- ✅ Easy to update/delete

---

## 🧪 Testing Checklist

After migration, test these scenarios:

### **Schools**

- [ ] Create school without logo
- [ ] Create school with logo (POST /schools/with-logo)
- [ ] Update school logo (PATCH /schools/:id/logo)
- [ ] Delete school (logo should remain accessible until cleanup)
- [ ] Get school with logo (GET /schools/:id)

### **Users**

- [ ] Create user without avatar
- [ ] Create user with avatar (POST /users/with-avatar)
- [ ] Update user avatar (PATCH /users/:id/avatar)
- [ ] Get user profile (avatar should display)

---

## 🔄 Rollback Plan

If issues occur, rollback with:

```bash
# Restore previous migration
npx prisma migrate resolve --rolled-back add_logo_avatar_fields

# Or manually:
ALTER TABLE schools DROP COLUMN logo, DROP COLUMN website;
ALTER TABLE users RENAME COLUMN avatar TO image;
```

---

## 📌 Related Files

**Schema:**

- `prisma/schema.prisma` - Updated Models

**Controllers:**

- `src/modules/platform/schools/schools.controller.ts` - createWithLogo, updateLogo
- `src/modules/platform/users/users.controller.ts` - createWithAvatar, updateAvatar

**Services:**

- `src/modules/platform/schools/schools.service.ts` - create, update methods
- `src/modules/platform/users/users.service.ts` - create, update methods

**DTOs:**

- `src/modules/platform/schools/dto/create-school.dto.ts` - Add logo, website
- `src/modules/platform/users/dto/create-user.dto.ts` - Change image to avatar

**Entities:**

- `src/modules/platform/schools/entities/school.entity.ts` - Already has logo field
- `src/modules/platform/users/entities/user.entity.ts` - Update image to avatar

---

## 🎯 Next Steps

1. ✅ Run migration: `npx prisma migrate dev`
2. ✅ Update DTOs to include new fields
3. ✅ Update controllers to handle logo/avatar properly
4. ✅ Update services to use new field names
5. ✅ Test all upload endpoints
6. ✅ Update frontend to use new field names

---

## 💡 Notes

- **Logo URLs** should be absolute paths (e.g., `http://localhost:8000/uploads/...`)
- **Old data migration**: If existing schools/users have logos in uploads table, run a data migration script
- **File storage**: Physical files still stored in `uploads` folder, only URL stored in database
- **Cleanup**: Consider adding a cleanup job for orphaned files in uploads folder
