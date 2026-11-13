# 🔧 Fix: Foreign Key Constraint Error

## 📅 تاريخ الإصلاح: 3 نوفمبر 2025

---

## ❌ المشكلة:

```
Foreign key constraint violated on the constraint: `teachers_userId_fkey`
```

### السبب:

عند إنشاء User جديد مع `userType` (Teacher/Student/Parent)، كان الكود يحاول إنشاء الـ related record (مثل `teachers`) **داخل نفس الـ Transaction** لكن باستخدام **`this.prisma`** بدلاً من **`prisma`** (الـ transaction client).

### النتيجة:

- الـ `User` تم إنشاؤه داخل الـ transaction ✅
- لكن لما حاولنا نعمل `teachers.create()` باستخدام `this.prisma` ❌
- الـ `this.prisma` **مش شايف** الـ User اللي لسه متعمل جوا الـ transaction!
- Foreign Key Constraint فشل لأن الـ `userId` "مش موجود" من وجهة نظر `this.prisma`

---

## ✅ الحل:

### تمرير الـ Prisma Client للـ Helper Methods:

```typescript
// Before ❌
private async createTeacherRecord(userId: string, schoolId: string) {
  return await this.prisma.teachers.create({ // Using wrong client!
    data: { userId, schoolId },
  });
}

// After ✅
private async createTeacherRecord(
  prismaClient: any, // Accept Prisma client parameter
  userId: string,
  schoolId: string
) {
  return await prismaClient.teachers.create({ // Use the passed client
    data: { userId, schoolId },
  });
}
```

### استخدام الـ Transaction Client:

```typescript
// Inside transaction
const result = await this.prisma.$transaction(async (prisma) => {
  // 1. Create User
  const createdUser = await prisma.users.create({...});

  // 2. Create related record using SAME transaction client
  if (createdUser.roles?.name && schoolId) {
    await this.createRelatedRecord(
      prisma, // ✅ Pass transaction client
      createdUser.id,
      createdUser.roles.name,
      schoolId,
      createUserDto,
    );
  }

  return createdUser;
});
```

### خارج الـ Transaction (في `createWithType`):

```typescript
// User already exists, use main client
await this.createRelatedRecord(
  this.prisma, // ✅ Use main Prisma client
  user.id,
  role.name,
  schoolId,
  additionalData,
);
```

---

## 🔍 التغييرات المطلوبة:

### 1. Helper Methods

تم تعديل كل الـ helper methods لقبول `prismaClient` كـ parameter أول:

```typescript
// Student
private async createStudentRecord(
  prismaClient: any, // ✅ Added
  userId: string,
  schoolId: string,
  additionalData?: { gradeLevelId?: string; classId?: string }
)

// Teacher
private async createTeacherRecord(
  prismaClient: any, // ✅ Added
  userId: string,
  schoolId: string
)

// Parent
private async createParentRecord(
  prismaClient: any, // ✅ Added
  userId: string,
  schoolId: string,
  additionalData?: { relationship?: string }
)

// Main orchestrator
private async createRelatedRecord(
  prismaClient: any, // ✅ Added
  userId: string,
  userType: string,
  schoolId: string,
  additionalData?: any
)
```

### 2. Transaction Call Site

```typescript
await this.createRelatedRecord(
  prisma, // ✅ Pass transaction client
  createdUser.id,
  createdUser.roles.name,
  schoolId,
  createUserDto,
);
```

### 3. Non-Transaction Call Site (`createWithType`)

```typescript
await this.createRelatedRecord(
  this.prisma, // ✅ Use main Prisma client
  user.id,
  role.name,
  schoolId,
  additionalData,
);
```

---

## 🎯 لماذا هذا الحل صحيح؟

### Transaction Isolation:

عندما نستخدم `$transaction()`:

- أي عملية تتم باستخدام **`prisma`** (الـ parameter) تكون **داخل** الـ transaction
- أي عملية تتم باستخدام **`this.prisma`** تكون **خارج** الـ transaction
- الـ Foreign Keys يجب أن تُرى من **نفس الـ context**!

### في الـ Transaction:

```
User Creation (prisma) → teachers.create(prisma)
     ✅ Both in same transaction
     ✅ Foreign key visible
```

### لو استخدمنا `this.prisma`:

```
User Creation (prisma) → teachers.create(this.prisma)
     ❌ User in transaction (not committed)
     ❌ this.prisma can't see uncommitted user
     ❌ Foreign key constraint fails
```

---

## 📊 الحالات المدعومة الآن:

| Scenario                     | Context        | Prisma Client Used | Status |
| ---------------------------- | -------------- | ------------------ | ------ |
| Create simple user           | Transaction    | `prisma` (txn)     | ✅     |
| Create user + related record | Transaction    | `prisma` (txn)     | ✅     |
| createWithType (Teacher)     | No Transaction | `this.prisma`      | ✅     |
| createWithType (Student)     | No Transaction | `this.prisma`      | ✅     |
| createWithType (Parent)      | No Transaction | `this.prisma`      | ✅     |

---

## 🧪 للتجربة:

### Test 1: Create Teacher

```bash
POST /api/v1/users
{
  "fullName": "Ahmed Hassan",
  "email": "ahmed.teacher@school.com",
  "password": "Test123!",
  "userType": "TEACHER",
  "specialization": "Mathematics",
  "schoolId": "your-school-id"
}
```

**Expected Result:** ✅ User + Teacher record created

### Test 2: Create Student

```bash
POST /api/v1/users
{
  "fullName": "Student Name",
  "email": "student@school.com",
  "password": "Test123!",
  "userType": "STUDENT",
  "gradeLevelId": "your-grade-level-id",
  "schoolId": "your-school-id"
}
```

**Expected Result:** ✅ User + Student record created

### Test 3: Create Parent

```bash
POST /api/v1/users
{
  "fullName": "Parent Name",
  "email": "parent@school.com",
  "password": "Test123!",
  "userType": "PARENT",
  "relationship": "Father",
  "schoolId": "your-school-id"
}
```

**Expected Result:** ✅ User + Parent record created

---

## 🎉 النتيجة:

✅ **Foreign Key Constraints تعمل بشكل صحيح الآن!**  
✅ **Transaction Safety محفوظة!**  
✅ **All user types supported!**

---

**الحالة:** ✅ Fixed & Ready for Testing
**آخر تحديث:** 3 نوفمبر 2025
