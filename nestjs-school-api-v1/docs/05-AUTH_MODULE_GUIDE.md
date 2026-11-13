# 🔐 دليل Auth Module - المصادقة والترخيص

## 📋 نظرة عامة

الـ **Auth Module** يوفر نظام مصادقة وترخيص كامل مع:

- ✅ JWT Authentication (Access & Refresh Tokens)
- ✅ Role-Based Access Control (RBAC)
- ✅ Permission-Based Authorization
- ✅ School-Level Access Control (Multi-tenancy)
- ✅ Token Revocation & Session Management
- ✅ Failed Login Attempts Tracking
- ✅ Device & IP Tracking

---

## 🏗️ الهيكل

```
src/modules/platform/auth/
├── dto/                    # Data Transfer Objects
│   ├── login.dto.ts
│   ├── refresh-token.dto.ts
│   └── index.ts
├── guards/                 # Guards للحماية
│   ├── jwt-auth.guard.ts
│   ├── roles.guard.ts
│   ├── permissions.guard.ts
│   └── school-access.guard.ts
├── strategies/             # Passport Strategies
│   └── jwt.strategy.ts
├── decorators/             # Custom Decorators
│   ├── public.decorator.ts
│   ├── roles.decorator.ts
│   ├── permissions.decorator.ts
│   ├── school-access.decorator.ts
│   ├── current-user.decorator.ts
│   └── index.ts
├── auth.service.ts         # Business Logic
├── auth.controller.ts      # API Endpoints
└── auth.module.ts          # Module Definition
```

---

## 🚀 API Endpoints

### 1️⃣ Login - تسجيل الدخول

```http
POST /api/v1/auth/login
Content-Type: application/json

{
  "email": "admin@school.com",
  "password": "password123"
}
```

**Response:**

```json
{
  "user": {
    "id": "uuid",
    "email": "admin@school.com",
    "fullName": "Admin User",
    "role": "ADMIN",
    "schoolId": "school-uuid",
    "schoolName": "School Name",
    "permissions": ["VIEW_STUDENTS", "CREATE_STUDENTS"]
  },
  "accessToken": "eyJhbGciOiJIUzI1NiIs...",
  "refreshToken": "eyJhbGciOiJIUzI1NiIs..."
}
```

---

### 2️⃣ Refresh Token - تجديد الـ Access Token

```http
POST /api/v1/auth/refresh
Content-Type: application/json

{
  "refreshToken": "eyJhbGciOiJIUzI1NiIs..."
}
```

**Response:**

```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIs..."
}
```

---

### 3️⃣ Logout - تسجيل الخروج

```http
POST /api/v1/auth/logout
Authorization: Bearer {accessToken}
Content-Type: application/json

{
  "refreshToken": "eyJhbGciOiJIUzI1NiIs..." // اختياري
}
```

**Response:**

```json
{
  "message": "Logged out successfully"
}
```

---

### 4️⃣ Get Current User - بيانات المستخدم الحالي

```http
GET /api/v1/auth/me
Authorization: Bearer {accessToken}
```

**Response:**

```json
{
  "user": {
    "id": "uuid",
    "email": "admin@school.com",
    "fullName": "Admin User",
    "role": "ADMIN",
    "schoolId": "school-uuid",
    "permissions": ["VIEW_STUDENTS", "CREATE_STUDENTS"]
  }
}
```

---

### 5️⃣ Revoke All Tokens - إلغاء جميع الجلسات

```http
POST /api/v1/auth/revoke-all
Authorization: Bearer {accessToken}
```

**Response:**

```json
{
  "message": "All sessions terminated"
}
```

---

## 🛡️ استخدام Guards و Decorators

### 1️⃣ حماية Route بـ JWT

```typescript
import { Controller, Get, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../platform/auth/guards/jwt-auth.guard';

@Controller('students')
@UseGuards(JwtAuthGuard) // تطبيق على كل الـ routes
export class StudentsController {
  @Get()
  findAll() {
    // محمي تلقائياً
  }
}
```

**ملاحظة:** `JwtAuthGuard` مُطبّق globally، يعني كل الـ routes محمية تلقائياً (ماعدا `@Public()`)

---

### 2️⃣ Routes عامة (بدون حماية)

```typescript
import { Controller, Post } from '@nestjs/common';
import { Public } from '../platform/auth/decorators';

@Controller('auth')
export class AuthController {
  @Public() // Route عام
  @Post('login')
  login() {
    // ...
  }
}
```

---

### 3️⃣ التحقق من الـ Role

```typescript
import { Controller, Get } from '@nestjs/common';
import { Roles } from '../platform/auth/decorators';

@Controller('admin')
export class AdminController {
  @Get('dashboard')
  @Roles('ADMIN', 'PRINCIPAL') // يتطلب أحد هذه الـ roles
  getDashboard() {
    // فقط ADMIN أو PRINCIPAL
  }
}
```

---

### 4️⃣ التحقق من الصلاحيات (Permissions)

```typescript
import { Controller, Post } from '@nestjs/common';
import { RequirePermissions } from '../platform/auth/decorators';

@Controller('students')
export class StudentsController {
  @Post()
  @RequirePermissions('CREATE_STUDENTS') // يتطلب هذه الصلاحية
  create() {
    // فقط من لديه CREATE_STUDENTS
  }

  @Get()
  @RequirePermissions('VIEW_STUDENTS', 'VIEW_ALL_DATA') // يتطلب كل الصلاحيات
  findAll() {
    // ...
  }
}
```

---

### 5️⃣ التحقق من الوصول للمدرسة (Multi-tenancy)

```typescript
import { Controller, Get, Param } from '@nestjs/common';
import { RequireSchoolAccess } from '../platform/auth/decorators';

@Controller('schools/:schoolId/students')
export class StudentsController {
  @Get()
  @RequireSchoolAccess() // يتحقق من schoolId
  findAll(@Param('schoolId') schoolId: string) {
    // المستخدم يجب أن ينتمي لنفس المدرسة
    // أو يكون ADMIN/PRINCIPAL
  }
}
```

---

### 6️⃣ الحصول على المستخدم الحالي

```typescript
import { Controller, Get } from '@nestjs/common';
import { CurrentUser } from '../platform/auth/decorators';

@Controller('profile')
export class ProfileController {
  @Get()
  getProfile(@CurrentUser() user: any) {
    // user يحتوي على بيانات المستخدم الحالي
    console.log(user.id, user.email, user.role);
  }

  @Get('email')
  getEmail(@CurrentUser('email') email: string) {
    // استخراج حقل معين فقط
    return { email };
  }
}
```

---

## 🔒 أمثلة متقدمة

### مثال 1: CRUD كامل مع صلاحيات

```typescript
import { Controller, Get, Post, Put, Delete, Param, Body } from '@nestjs/common';
import { Roles, RequirePermissions, RequireSchoolAccess, CurrentUser } from '../platform/auth/decorators';

@Controller('schools/:schoolId/students')
@RequireSchoolAccess() // تطبيق على كل الـ routes
export class StudentsController {
  @Get()
  @RequirePermissions('VIEW_STUDENTS')
  findAll(@Param('schoolId') schoolId: string) {
    // عرض الطلاب
  }

  @Post()
  @RequirePermissions('CREATE_STUDENTS')
  create(
    @Param('schoolId') schoolId: string,
    @Body() createDto: any,
    @CurrentUser('id') userId: string,
  ) {
    // إنشاء طالب جديد
  }

  @Put(':id')
  @RequirePermissions('UPDATE_STUDENTS')
  update(@Param('id') id: string, @Body() updateDto: any) {
    // تعديل طالب
  }

  @Delete(':id')
  @Roles('ADMIN', 'PRINCIPAL') // فقط ADMIN أو PRINCIPAL
  remove(@Param('id') id: string) {
    // حذف طالب
  }
}
```

---

### مثال 2: دمج Guards متعددة

```typescript
@Controller('sensitive-data')
export class SensitiveController {
  @Get()
  @Roles('ADMIN')
  @RequirePermissions('VIEW_SENSITIVE_DATA')
  @RequireSchoolAccess()
  getSensitiveData(@CurrentUser() user: any, @Param('schoolId') schoolId: string) {
    // 1. المستخدم يجب أن يكون ADMIN
    // 2. لديه صلاحية VIEW_SENSITIVE_DATA
    // 3. ينتمي لنفس المدرسة
  }
}
```

---

## 🔐 كيف يعمل النظام؟

### 1️⃣ Login Flow

```
1. المستخدم يرسل email & password
2. التحقق من البيانات في جدول Users
3. التحقق من حالة الحساب (Active/Inactive)
4. التحقق من محاولات الدخول الفاشلة
5. التحقق من كلمة المرور (bcrypt)
6. إنشاء Access Token & Refresh Token
7. حفظ Refresh Token في جدول RefreshTokens
8. استخراج الصلاحيات من جدول UserPermissions
9. إرجاع البيانات + Tokens
```

---

### 2️⃣ Protected Route Flow

```
1. Request يصل مع Authorization: Bearer {token}
2. JwtAuthGuard يستخرج الـ token
3. JwtStrategy يفك تشفير الـ token
4. التحقق من tokenVersion (للـ revoke)
5. جلب بيانات المستخدم + الصلاحيات
6. إضافة البيانات إلى req.user
7. RolesGuard يتحقق من الـ role
8. PermissionsGuard يتحقق من الصلاحيات
9. SchoolAccessGuard يتحقق من الوصول للمدرسة
10. تنفيذ الـ Controller
```

---

### 3️⃣ Token Refresh Flow

```
1. المستخدم يرسل Refresh Token
2. التحقق من التوقيع
3. البحث عن الـ token في جدول RefreshTokens
4. التحقق من expiry date
5. التحقق من tokenVersion
6. إنشاء Access Token جديد
7. إرجاع الـ token الجديد
```

---

### 4️⃣ Revoke Tokens Flow

```
1. زيادة tokenVersion في جدول Users
2. حذف جميع Refresh Tokens من الجدول
3. كل الـ tokens القديمة تصبح invalid
```

---

## 📊 جداول Database المستخدمة

| الجدول            | الوصف                                                 |
| ----------------- | ----------------------------------------------------- |
| `Users`           | بيانات المستخدمين (email, passwordHash, tokenVersion) |
| `Roles`           | الأدوار (ADMIN, TEACHER, STUDENT, etc.)               |
| `Permissions`     | الصلاحيات (CREATE_STUDENTS, VIEW_GRADES, etc.)        |
| `UserPermissions` | ربط المستخدمين بالصلاحيات                             |
| `RefreshTokens`   | تخزين refresh tokens مع deviceInfo و ipAddress        |
| `Schools`         | المدارس (للـ multi-tenancy)                           |

---

## ⚙️ الإعدادات المطلوبة (.env)

```env
# JWT Configuration
JWT_ACCESS_SECRET=your_super_secret_access_key_change_this_in_production
JWT_REFRESH_SECRET=your_super_secret_refresh_key_change_this_in_production
JWT_ACCESS_EXPIRY=15m
JWT_REFRESH_EXPIRY=7d

# Database
DATABASE_URL=postgresql://user:password@localhost:5432/school_db
```

---

## 🎯 Best Practices

### ✅ DO

```typescript
// استخدم @Public() للـ routes العامة فقط
@Public()
@Post('login')

// استخدم Decorators بوضوح
@Roles('ADMIN')
@RequirePermissions('DELETE_USER')

// احصل على المستخدم من @CurrentUser
@Get()
getProfile(@CurrentUser() user: any) {}
```

### ❌ DON'T

```typescript
// لا تحفظ الـ tokens في localStorage (XSS risk)
// استخدم httpOnly cookies بدلاً منها

// لا تستخدم hardcoded roles
@Roles('admin') // ❌ lowercase
@Roles('ADMIN') // ✅ uppercase

// لا تنسى @Public() للـ routes العامة
@Post('login') // ❌ سيتطلب authentication
@Public()
@Post('login') // ✅
```

---

## 🔧 Troubleshooting

### مشكلة: "Unauthorized" دائماً

```typescript
// تأكد من:
1. JWT_ACCESS_SECRET موجود في .env
2. الـ token صحيح في Authorization header
3. استخدمت @Public() للـ routes العامة
```

### مشكلة: "Token has been revoked"

```typescript
// السبب: tokenVersion تغيّر
// الحل: login مرة أخرى للحصول على token جديد
```

### مشكلة: "Required permissions"

```typescript
// تأكد من:
1. المستخدم لديه الصلاحية في جدول UserPermissions
2. granted = true
3. اسم الصلاحية صحيح
```

---

## 🚀 ما التالي؟

بعد Auth Module، يمكنك:

1. ✅ إنشاء Schools Module للـ CRUD
2. ✅ إنشاء Users Module لإدارة المستخدمين
3. ✅ إنشاء Roles & Permissions Module
4. ✅ إضافة Swagger Documentation
5. ✅ إضافة Rate Limiting
6. ✅ إضافة 2FA (Two-Factor Authentication)

---

**Auth Module جاهز 100%! 🎉**

استخدمه في كل الـ modules القادمة للحماية والترخيص.
