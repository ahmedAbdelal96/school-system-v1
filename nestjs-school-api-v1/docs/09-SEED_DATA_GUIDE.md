# 🌱 Seed Data Guide

دليل شامل لملء قاعدة البيانات ببيانات تجريبية.

---

## 📊 ما الذي يتم إنشاؤه؟

### 1. **Super Admins** (2 مستخدمين)

- ✅ غير مربوطين بأي مدرسة
- ✅ صلاحيات كاملة على النظام بأكمله
- ✅ يستطيعون إدارة جميع المدارس

### 2. **Schools** (3 مدارس)

- ✅ International School of Cairo (ISC001)
- ✅ British International School (BIS002)
- ✅ American Academy (AA003)

### 3. **لكل مدرسة:**

- ✅ **Academic Year**: سنة دراسية واحدة (2024-2025)
- ✅ **Grade Levels**: 12 مستوى دراسي (Grade 1 → Grade 12)
- ✅ **Subjects**: 10 مواد دراسية (Math, English, Science, etc.)
- ✅ **Classes**: ~24 فصل (2 فصل لكل grade level)
- ✅ **Admin**: 1 مدير + 1 أدمن
- ✅ **Teachers**: ~20 معلم (2 معلم لكل مادة)
- ✅ **Students**: ~360 طالب (15 طالب لكل فصل)
- ✅ **Parents**: ~360 ولي أمر (ولي أمر لكل طالب)

---

## 🚀 كيفية التشغيل

### 1️⃣ Seed البيانات من الصفر

```bash
npm run db:seed
```

### 2️⃣ Reset كامل للداتابيز + Seed

```bash
npm run db:reset
```

⚠️ **تحذير**: `db:reset` سيحذف **كل البيانات** الحالية!

---

## 🔐 بيانات الدخول

### 🔴 Super Admin

```
Email: superadmin@smartschool.com
Password: admin123
```

```
Email: sysadmin@smartschool.com
Password: admin123
```

---

### 🏫 School Admins

#### International School of Cairo

```
Principal:
  Email: principal@isc001.edu.eg
  Password: admin123

Admin:
  Email: admin@isc001.edu.eg
  Password: admin123
```

#### British International School

```
Principal:
  Email: principal@bis002.edu.eg
  Password: admin123

Admin:
  Email: admin@bis002.edu.eg
  Password: admin123
```

#### American Academy

```
Principal:
  Email: principal@aa003.edu.eg
  Password: admin123

Admin:
  Email: admin@aa003.edu.eg
  Password: admin123
```

---

### 👨‍🏫 Teachers

```
Email: [firstname].[lastname]@[school-code].edu.eg
Password: teacher123

Example:
  ahmed.hassan@isc001.edu.eg
  sara.ali@bis002.edu.eg
```

💡 **ملاحظة**: راجع قاعدة البيانات للحصول على قائمة كاملة بأسماء المعلمين.

---

### 👨‍🎓 Students

```
Email: [firstname].[lastname].s[number]@[school-code].edu.eg
Password: student123

Example:
  ahmed.hassan.s1@isc001.edu.eg
  sara.ali.s2@bis002.edu.eg
```

---

### 👨‍👩‍👦 Parents

```
Email: [firstname].[lastname].p[number]@gmail.com
Password: parent123

Example:
  ahmed.hassan.p1@gmail.com
  sara.ali.p2@gmail.com
```

---

## 🏗️ هيكل البيانات المُنشأة

```
public schema (Main Database)
├── Roles (6 roles)
│   ├── SUPER_ADMIN
│   ├── ADMIN
│   ├── PRINCIPAL
│   ├── TEACHER
│   ├── STUDENT
│   └── PARENT
│
├── Permissions (24 permissions)
│   ├── VIEW_SCHOOLS, CREATE_SCHOOLS, ...
│   ├── VIEW_USERS, CREATE_USERS, ...
│   ├── VIEW_STUDENTS, CREATE_STUDENTS, ...
│   └── ...
│
├── Super Admins (2 users)
│   ├── superadmin@smartschool.com
│   └── sysadmin@smartschool.com
│
└── Schools (3 schools)
    ├── International School of Cairo (ISC001)
    ├── British International School (BIS002)
    └── American Academy (AA003)

Each School Has:
├── Academic Year (1)
├── Grade Levels (12)
├── Subjects (10)
├── Classes (24)
├── Admin + Principal (2)
├── Teachers (20)
├── Students (360)
└── Parents (360)
```

---

## 📈 إحصائيات البيانات

| نوع البيانات    | العدد الكلي     |
| --------------- | --------------- |
| Super Admins    | 2               |
| Schools         | 3               |
| Classes         | 72 (24 × 3)     |
| Teachers        | 60 (20 × 3)     |
| Students        | 1,080 (360 × 3) |
| Parents         | 1,080 (360 × 3) |
| **Total Users** | **~2,200**      |

---

## 🎯 كيفية اختبار البيانات

### 1. تسجيل الدخول كـ Super Admin

```bash
POST /api/v1/auth/login
{
  "email": "superadmin@smartschool.com",
  "password": "admin123"
}
```

### 2. عرض جميع المدارس

```bash
GET /api/v1/schools
Authorization: Bearer {accessToken}
```

### 3. تسجيل الدخول كمدير مدرسة

```bash
POST /api/v1/auth/login
{
  "email": "admin@isc001.edu.eg",
  "password": "admin123"
}
```

### 4. عرض طلاب المدرسة

```bash
GET /api/v1/students
Authorization: Bearer {accessToken}
```

---

## 🔄 Multi-Schema Notes

- ✅ جميع البيانات حالياً في `public` schema
- ✅ عند تطبيق Multi-Schema:
  - كل مدرسة ستحصل على `schema` خاص بها
  - `SchemaManagerService.createSchoolSchema()` سيُنشئ schemas منفصلة
  - `SchemaManagerService.seedSchoolData()` سيملأها بالبيانات

---

## 🛠️ تخصيص البيانات

لتخصيص البيانات المُنشأة، عدّل على:

```
prisma/seed/seed.ts
```

### أمثلة:

- تغيير عدد الطلاب لكل فصل (السطر 557):

  ```typescript
  for (let i = 0; i < 15; i++) { // غيّر 15 للعدد المطلوب
  ```

- إضافة مواد جديدة (السطر 310):

  ```typescript
  const subjects = [
    { name: 'Art', nameAr: 'الفنون', code: 'ART' },
    // ... أضف المزيد
  ];
  ```

- تغيير كلمات المرور (السطر 137, 380, 527):
  ```typescript
  const passwordHash = await hashPassword('your-password');
  ```

---

## 🐛 استكشاف الأخطاء

### ❌ Error: `Table 'Users' does not exist`

```bash
# تأكد من تشغيل migrations أولاً
npx prisma migrate dev
```

### ❌ Error: `Unique constraint failed on Users.email`

```bash
# البيانات موجودة مسبقاً، استخدم reset
npm run db:reset
```

### ❌ Error: `Cannot find module 'ts-node'`

```bash
npm install -D ts-node
```

---

## ✅ Next Steps

بعد seed البيانات، جرّب:

1. ✅ تسجيل الدخول بجميع الأدوار
2. ✅ اختبار الصلاحيات (Permissions)
3. ✅ إنشاء APIs للمدارس والطلاب
4. ✅ تطبيق Multi-Schema للمدارس

---

## 📚 Related Docs

- [Multi-Schema Guide](./03-MULTI_SCHEMA_GUIDE.md)
- [Auth Module Guide](./05-AUTH_MODULE_GUIDE.md)
- [Quick Start](./08-QUICK_START.md)

---

**تم إنشاؤه بواسطة**: NestJS School Management System  
**التاريخ**: October 2025
