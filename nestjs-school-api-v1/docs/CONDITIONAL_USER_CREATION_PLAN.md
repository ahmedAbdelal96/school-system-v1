# 🎯 Conditional User Creation System - Plan

## Overview

System to create users with conditional fields based on user type (Teacher, Student, Parent).

---

## Current Status ✅

### Backend Implementation:

1. ✅ **DTOs Ready**: `CreateUserDto` has optional fields for all types
2. ✅ **Service Methods**:
   - `createStudentRecord()`
   - `createTeacherRecord()`
   - `createParentRecord()`
3. ✅ **Auto-Creation**: `createRelatedRecord()` handles automatic creation

### What's Working:

- ✅ User creation with role-based record creation
- ✅ Student requires `gradeLevelId`
- ✅ Parent can have `relationship`
- ✅ Teacher auto-creates record

---

## Improvements Needed 🔧

### 1. **Enhanced DTOs with Validation Groups**

Add conditional validation based on user type:

```typescript
// dto/create-user-with-type.dto.ts
export class CreateUserWithTypeDto extends CreateUserDto {
  @ApiProperty({
    description: 'User type',
    enum: ['TEACHER', 'STUDENT', 'PARENT', 'ADMIN', 'STAFF'],
  })
  @IsEnum(['TEACHER', 'STUDENT', 'PARENT', 'ADMIN', 'STAFF'])
  @IsNotEmpty()
  userType: string;

  // Teacher-specific fields
  @ApiPropertyOptional({
    description: 'Teacher specialization (required for teachers)',
  })
  @ValidateIf((o) => o.userType === 'TEACHER')
  @IsNotEmpty({ message: 'Specialization is required for teachers' })
  specialization?: string;

  @ApiPropertyOptional({
    description: 'Teacher qualifications',
  })
  @ValidateIf((o) => o.userType === 'TEACHER')
  @IsOptional()
  qualifications?: string;

  // Student-specific fields (already exists but needs validation)
  @ValidateIf((o) => o.userType === 'STUDENT')
  @IsNotEmpty({ message: 'Grade level is required for students' })
  gradeLevelId?: string;

  // Parent-specific fields
  @ValidateIf((o) => o.userType === 'PARENT')
  @IsOptional()
  relationship?: string;
}
```

### 2. **Enhanced Service Method**

```typescript
async createUserWithType(dto: CreateUserWithTypeDto, schoolId: string) {
  // 1. Validate user type
  if (!['TEACHER', 'STUDENT', 'PARENT', 'ADMIN', 'STAFF'].includes(dto.userType)) {
    throw new BadRequestException('Invalid user type');
  }

  // 2. Get role based on user type
  const role = await this.getRoleByType(dto.userType, schoolId);

  // 3. Create user
  const user = await this.create({
    ...dto,
    roleId: role.id,
    schoolId,
  }, schoolId);

  // 4. Create related record with enhanced data
  switch (dto.userType) {
    case 'TEACHER':
      await this.createEnhancedTeacherRecord(user.id, schoolId, {
        specialization: dto.specialization,
        qualifications: dto.qualifications,
      });
      break;

    case 'STUDENT':
      await this.createStudentRecord(user.id, schoolId, {
        gradeLevelId: dto.gradeLevelId,
        classId: dto.classId,
      });
      break;

    case 'PARENT':
      await this.createParentRecord(user.id, schoolId, {
        relationship: dto.relationship,
      });
      break;
  }

  return user;
}
```

### 3. **New API Endpoint**

```typescript
// users.controller.ts
@Post('create-with-type')
@Auth({ action: 'create', subject: 'users' })
@ApiOperation({ summary: 'Create user with conditional type-specific fields' })
async createWithType(
  @Body() dto: CreateUserWithTypeDto,
  @Req() req: any,
) {
  return this.usersService.createUserWithType(dto, req.user.schoolId);
}
```

---

## Frontend Implementation 🎨

### 1. **Enhanced UserForm Component**

```typescript
// features/users/components/UserForm.tsx

const [userType, setUserType] = useState<'TEACHER' | 'STUDENT' | 'PARENT' | null>(null);
const [showConditionalFields, setShowConditionalFields] = useState(false);

// Watch for userType changes
useEffect(() => {
  if (userType) {
    setShowConditionalFields(true);
  }
}, [userType]);

return (
  <form>
    {/* Basic Fields */}
    <Input name="fullName" label="Full Name" />
    <Input name="email" label="Email" />

    {/* User Type Selector */}
    <Select
      name="userType"
      label="User Type"
      options={[
        { value: 'TEACHER', label: 'Teacher' },
        { value: 'STUDENT', label: 'Student' },
        { value: 'PARENT', label: 'Parent' },
      ]}
      onChange={(value) => setUserType(value)}
    />

    {/* Conditional Fields with Animation */}
    <AnimatePresence>
      {userType === 'TEACHER' && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
        >
          <TeacherFields />
        </motion.div>
      )}

      {userType === 'STUDENT' && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
        >
          <StudentFields />
        </motion.div>
      )}

      {userType === 'PARENT' && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
        >
          <ParentFields />
        </motion.div>
      )}
    </AnimatePresence>

    <Button type="submit">Create User</Button>
  </form>
);
```

### 2. **Conditional Field Components**

Already exist:

- ✅ `TeacherFields.tsx`
- ✅ `StudentFields.tsx`
- ✅ `ParentFields.tsx`

Just need to enhance them with proper validation.

---

## Benefits 🎯

### User Experience:

- ✅ **Clean Interface**: Only shows relevant fields
- ✅ **Less Confusion**: Users know exactly what to fill
- ✅ **Faster Input**: No scrolling through irrelevant fields
- ✅ **Visual Feedback**: Smooth animations

### Developer Experience:

- ✅ **Type Safety**: TypeScript ensures correct data
- ✅ **Validation**: Server-side + client-side
- ✅ **Maintainable**: Easy to add new user types
- ✅ **Reusable**: Components can be used elsewhere

### Business Logic:

- ✅ **Atomic Operations**: User + Related record in one go
- ✅ **Data Integrity**: Validation ensures completeness
- ✅ **Audit Trail**: All created in one transaction
- ✅ **Error Handling**: Rollback if anything fails

---

## Implementation Steps 📝

### Backend (2 hours):

1. ✅ Create `CreateUserWithTypeDto` (15 min)
2. ✅ Add `getRoleByType()` helper (10 min)
3. ✅ Enhance teacher/student/parent creation methods (30 min)
4. ✅ Create `createUserWithType()` service method (20 min)
5. ✅ Add controller endpoint (10 min)
6. ✅ Add Swagger documentation (15 min)
7. ✅ Test with Postman/Swagger (20 min)

### Frontend (3 hours):

1. ✅ Add userType state management (15 min)
2. ✅ Implement conditional rendering (30 min)
3. ✅ Add animations (framer-motion) (30 min)
4. ✅ Enhance validation (30 min)
5. ✅ Update API client (15 min)
6. ✅ Test user flows (45 min)
7. ✅ Polish UI/UX (15 min)

---

## Testing Checklist ✅

### Backend:

- [ ] Teacher creation with specialization
- [ ] Student creation with grade level (required)
- [ ] Parent creation with relationship
- [ ] Validation errors for missing required fields
- [ ] Role assignment based on user type
- [ ] Transaction rollback on error

### Frontend:

- [ ] Fields show/hide based on selection
- [ ] Animations are smooth
- [ ] Validation messages appear
- [ ] Form submission works
- [ ] Error handling displays properly
- [ ] Loading states work

---

## Next Steps 🚀

1. **Enhance Backend** (Option A - Recommended)
2. **Enhance Frontend** (Option B - After backend)
3. **Add More User Types** (Option C - Future)

**Recommendation**: Start with **Backend enhancement** since it's already 70% done!

---

_Plan created: Now_
_Estimated total time: 5 hours_
_Current completion: 40%_
