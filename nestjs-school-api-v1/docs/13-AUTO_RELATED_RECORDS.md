# Auto-Create Related Records Feature

## 📌 Overview

عند إنشاء User جديد، يتم إنشاء السجل المرتبط تلقائياً بناءً على نوع المستخدم (Role).

## ✨ Features

### Automatic Record Creation

- **Student Role** → ينشئ سجل في جدول `Students`
- **Teacher Role** → ينشئ سجل في جدول `Teachers`
- **Parent Role** → ينشئ سجل في جدول `Parents`
- **Admin Roles** → لا تحتاج سجلات إضافية

### Transaction Safety

- كل العمليات تتم داخل Database Transaction
- إذا فشلت أي عملية، يتم إلغاء الكل (Rollback)
- يضمن Data Consistency

## 🔧 Implementation

### 1. Helper Functions

```typescript
// إنشاء سجل طالب
private async createStudentRecord(
  userId: string,
  schoolId: string,
  additionalData?: { gradeLevelId?: string; classId?: string }
)

// إنشاء سجل معلم
private async createTeacherRecord(
  userId: string,
  schoolId: string
)

// إنشاء سجل ولي أمر
private async createParentRecord(
  userId: string,
  schoolId: string,
  additionalData?: { relationship?: string }
)

// Dispatcher function
private async createRelatedRecord(
  userId: string,
  userType: string,
  schoolId: string,
  additionalData?: any
)
```

### 2. Modified Create Function

```typescript
async create(createUserDto: CreateUserDto, user: UserEntity) {
  // ... validations ...

  const result = await this.prisma.$transaction(async (prisma) => {
    // 1. Create User
    const createdUser = await prisma.users.create({ ... });

    // 2. Create related record based on role
    if (createdUser.roles?.name && schoolId) {
      await this.createRelatedRecord(
        createdUser.id,
        createdUser.roles.name,
        schoolId,
        createUserDto
      );
    }

    return createdUser;
  });

  return new UserEntity(result);
}
```

## 📝 Usage Examples

### Create Student

```typescript
POST /users
{
  "fullName": "أحمد محمد",
  "email": "ahmed@school.edu",
  "password": "Password123!",
  "roleId": "student-role-uuid",
  "schoolId": "school-uuid",
  "gradeLevelId": "grade-uuid",  // مطلوب للطلاب
  "classId": "class-uuid"         // اختياري
}
```

**Result:**

- ✅ User created in `users` table
- ✅ Student record created in `students` table
- ✅ Links: userId, schoolId, gradeLevelId, classId

### Create Teacher

```typescript
POST /users
{
  "fullName": "محمد علي",
  "email": "mohamed@school.edu",
  "password": "Password123!",
  "roleId": "teacher-role-uuid",
  "schoolId": "school-uuid"
}
```

**Result:**

- ✅ User created in `users` table
- ✅ Teacher record created in `teachers` table
- ✅ Links: userId, schoolId

### Create Parent

```typescript
POST /users
{
  "fullName": "خالد حسن",
  "email": "khaled@parent.com",
  "password": "Password123!",
  "roleId": "parent-role-uuid",
  "schoolId": "school-uuid",
  "relationship": "Father"  // اختياري
}
```

**Result:**

- ✅ User created in `users` table
- ✅ Parent record created in `parents` table
- ✅ Links: userId, schoolId, relationship

### Create Admin

```typescript
POST /users
{
  "fullName": "Admin User",
  "email": "admin@school.edu",
  "password": "Password123!",
  "roleId": "admin-role-uuid",
  "schoolId": "school-uuid"
}
```

**Result:**

- ✅ User created in `users` table
- ❌ No additional record (Admin doesn't need one)

## 🔍 Validation Rules

### For Students:

- ✅ `gradeLevelId` is **required**
- ✅ `classId` is optional
- ✅ `schoolId` is required

### For Teachers:

- ✅ `schoolId` is required
- ℹ️ No additional fields needed

### For Parents:

- ✅ `schoolId` is required
- ✅ `relationship` is optional (Father, Mother, Guardian, etc.)

## ⚠️ Error Handling

### Missing Required Fields

```json
{
  "statusCode": 400,
  "message": "gradeLevelId is required when creating a student",
  "error": "Bad Request"
}
```

### Transaction Rollback

إذا فشل إنشاء السجل المرتبط، يتم:

1. إلغاء إنشاء User
2. إرجاع الـ Database لحالتها السابقة
3. إرجاع خطأ واضح للمستخدم

### Example Error Log

```
[UsersService] Creating new user with email: student@school.edu
[UsersService] User created successfully with ID: abc-123
[UsersService] Creating student record for user abc-123
[UsersService] ERROR: Failed to create related record for user abc-123: gradeLevelId is required
```

## 📊 Database Relations

```mermaid
graph TD
    User[Users Table] -->|Student Role| Student[Students Table]
    User -->|Teacher Role| Teacher[Teachers Table]
    User -->|Parent Role| Parent[Parents Table]
    User -->|Admin Role| NoRecord[No Additional Record]
```

## ✅ Benefits

1. **Data Consistency**: User و Related Record يتم إنشاءهم معاً
2. **Atomic Operations**: إما ينجح الكل أو يفشل الكل
3. **Clean Code**: Functions منفصلة وسهلة الصيانة
4. **Extensible**: سهل إضافة أنواع جديدة
5. **Better UX**: خطوة واحدة بدلاً من اثنتين

## 🔮 Future Enhancements

- [ ] إضافة حقول إضافية للمعلمين (مثل التخصص)
- [ ] ربط تلقائي بين Parent و Student
- [ ] Validation أقوى للبيانات المطلوبة
- [ ] Events system للتنبيه عند إنشاء سجلات جديدة
- [ ] Audit logging لتتبع العمليات

## 📚 Related Documentation

- [Users Module Guide](./11-USERS_MODULE.md)
- [Students Module Guide](./12-STUDENTS_MODULE.md)
- [Authentication Guide](./05-AUTH_MODULE_GUIDE.md)

---

**Version:** 1.0.0  
**Last Updated:** 2024-01-15  
**Author:** Development Team
