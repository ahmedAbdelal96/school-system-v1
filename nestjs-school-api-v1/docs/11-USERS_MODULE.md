# 👥 Users Module Documentation

دليل شامل لاستخدام **Users Module** في النظام.

---

## 📋 نظرة عامة

**Users Module** مسؤول عن إدارة جميع المستخدمين في النظام، بما في ذلك:

- ✅ CRUD Operations (إنشاء، قراءة، تحديث، حذف)
- ✅ Role Assignment (تعيين الأدوار)
- ✅ Permissions Management (إدارة الصلاحيات)
- ✅ Password Management (إدارة كلمات المرور)
- ✅ School Access Management (ربط المستخدمين بالمدارس)
- ✅ User Statistics (إحصائيات المستخدم)
- ✅ Pagination & Filtering
- ✅ Search Functionality
- ✅ Soft Delete

---

## 🏗️ الهيكل

```
src/modules/platform/users/
├── dto/
│   ├── create-user.dto.ts           # DTO لإنشاء مستخدم
│   ├── update-user.dto.ts           # DTO لتحديث مستخدم
│   ├── query-users.dto.ts           # DTO للبحث والفلترة
│   ├── change-password.dto.ts       # DTO لتغيير كلمة المرور
│   ├── assign-role.dto.ts           # DTO لتعيين دور
│   ├── assign-permissions.dto.ts    # DTO لتعيين صلاحيات
│   └── index.ts
├── entities/
│   └── user.entity.ts               # Entity للـ Response
├── users.controller.ts              # Controller (Endpoints)
├── users.service.ts                 # Service (Business Logic)
└── users.module.ts                  # Module Configuration
```

---

## 🚀 API Endpoints

### 1️⃣ **إنشاء مستخدم جديد**

**Endpoint:** `POST /api/v1/users`

**Authorization:** Super Admin, Admin, Principal + Permission: `CREATE_USERS`

**Request Body:**

```json
{
  "fullName": "Ahmed Hassan",
  "email": "ahmed.hassan@school.edu.eg",
  "password": "Password123!",
  "phone": "+201234567890",
  "address": "123 Main St, Cairo, Egypt",
  "schoolId": "123e4567-e89b-12d3-a456-426614174000",
  "roleId": "123e4567-e89b-12d3-a456-426614174001"
}
```

**Response:** `201 Created`

```json
{
  "id": "user-uuid",
  "fullName": "Ahmed Hassan",
  "email": "ahmed.hassan@school.edu.eg",
  "phone": "+201234567890",
  "address": "123 Main St, Cairo, Egypt",
  "status": "Active",
  "schoolId": "school-uuid",
  "schoolName": "International School of Cairo",
  "roleId": "role-uuid",
  "roleName": "Teacher",
  "createdAt": "2024-01-01T00:00:00.000Z",
  "updatedAt": "2024-01-01T00:00:00.000Z"
}
```

---

### 2️⃣ **الحصول على قائمة المستخدمين**

**Endpoint:** `GET /api/v1/users`

**Authorization:** Super Admin, Admin, Principal + Permission: `VIEW_USERS`

**Query Parameters:**

- `page` (number, optional): رقم الصفحة (default: 1)
- `limit` (number, optional): عدد العناصر (default: 10, max: 100)
- `search` (string, optional): البحث في الاسم أو البريد
- `status` (enum, optional): `Active`, `Inactive`, `Suspended`, `Pending`
- `schoolId` (uuid, optional): فلترة حسب المدرسة
- `roleId` (uuid, optional): فلترة حسب الدور
- `sortBy` (string, optional): الترتيب حسب (default: `createdAt`)
- `sortOrder` (enum, optional): `asc`, `desc` (default: `desc`)

**Example:**

```
GET /api/v1/users?page=1&limit=20&search=Ahmed&status=Active&schoolId=xxx&sortBy=fullName&sortOrder=asc
```

**Response:** `200 OK`

```json
{
  "data": [
    {
      "id": "user-uuid",
      "fullName": "Ahmed Hassan",
      "email": "ahmed.hassan@school.edu.eg",
      "status": "Active",
      "schoolName": "International School",
      "roleName": "Teacher",
      "createdAt": "2024-01-01T00:00:00.000Z"
    }
  ],
  "meta": {
    "total": 100,
    "page": 1,
    "limit": 20,
    "totalPages": 5,
    "hasNextPage": true,
    "hasPreviousPage": false
  }
}
```

---

### 3️⃣ **الحصول على مستخدم واحد**

**Endpoint:** `GET /api/v1/users/:id`

**Authorization:** Super Admin, Admin, Principal + Permission: `VIEW_USERS`

**Response:** `200 OK`

```json
{
  "id": "user-uuid",
  "fullName": "Ahmed Hassan",
  "email": "ahmed.hassan@school.edu.eg",
  "phone": "+201234567890",
  "address": "123 Main St",
  "status": "Active",
  "schoolId": "school-uuid",
  "schoolName": "International School",
  "roleId": "role-uuid",
  "roleName": "Teacher",
  "failedLoginAttempts": 0,
  "lockUntil": null,
  "createdAt": "2024-01-01T00:00:00.000Z",
  "updatedAt": "2024-01-01T00:00:00.000Z"
}
```

---

### 4️⃣ **تحديث بيانات مستخدم**

**Endpoint:** `PATCH /api/v1/users/:id`

**Authorization:** Super Admin, Admin, Principal + Permission: `UPDATE_USERS`

**Request Body:** (جميع الحقول اختيارية)

```json
{
  "fullName": "Ahmed Hassan Updated",
  "phone": "+201234567891",
  "status": "Active",
  "roleId": "new-role-id"
}
```

**Response:** `200 OK` (نفس structure المستخدم)

---

### 5️⃣ **حذف مستخدم (Soft Delete)**

**Endpoint:** `DELETE /api/v1/users/:id`

**Authorization:** Super Admin only + Permission: `DELETE_USERS`

**Response:** `200 OK`

```json
{
  "message": "User deactivated successfully"
}
```

**ملاحظة:** المستخدم لا يُحذف فعلياً، بل يتم تغيير حالته إلى `Inactive`.

---

### 6️⃣ **تغيير كلمة المرور**

**Endpoint:** `PATCH /api/v1/users/:id/password`

**Authorization:** Permission: `UPDATE_USERS`

**Request Body:**

```json
{
  "currentPassword": "OldPassword123!",
  "newPassword": "NewPassword123!"
}
```

**Response:** `200 OK`

```json
{
  "message": "Password changed successfully"
}
```

**ملاحظة:**

- يتم التحقق من كلمة المرور الحالية
- يتم زيادة `tokenVersion` تلقائياً لإبطال جميع الجلسات

---

### 7️⃣ **تعيين دور للمستخدم**

**Endpoint:** `POST /api/v1/users/:id/role`

**Authorization:** Super Admin, Admin + Permission: `MANAGE_ROLES`

**Request Body:**

```json
{
  "roleId": "role-uuid"
}
```

**Response:** `200 OK` (بيانات المستخدم المحدثة)

---

### 8️⃣ **تعيين صلاحيات للمستخدم**

**Endpoint:** `POST /api/v1/users/:id/permissions`

**Authorization:** Super Admin, Admin + Permission: `MANAGE_PERMISSIONS`

**Request Body:**

```json
{
  "permissionIds": ["permission-uuid-1", "permission-uuid-2", "permission-uuid-3"]
}
```

**Response:** `200 OK`

```json
{
  "message": "Permissions assigned successfully",
  "assignedCount": 3
}
```

**ملاحظة:** يتم حذف الصلاحيات القديمة وإضافة الجديدة.

---

### 9️⃣ **إحصائيات المستخدم**

**Endpoint:** `GET /api/v1/users/:id/stats`

**Authorization:** Super Admin, Admin, Principal + Permission: `VIEW_USERS`

**Response:** `200 OK`

```json
{
  "userId": "user-uuid",
  "stats": {
    "activeSessions": 2,
    "permissionsCount": 15,
    "failedLoginAttempts": 0,
    "isLocked": false,
    "status": "Active"
  }
}
```

---

### 🔟 **الحصول على ملفي الشخصي**

**Endpoint:** `GET /api/v1/users/me/profile`

**Authorization:** Any authenticated user

**Response:** `200 OK` (بيانات المستخدم الحالي)

---

## 🔐 Authorization

### Roles & Permissions:

| Endpoint                    | Roles                         | Permissions        |
| --------------------------- | ----------------------------- | ------------------ |
| POST /users                 | SUPER_ADMIN, ADMIN, PRINCIPAL | CREATE_USERS       |
| GET /users                  | SUPER_ADMIN, ADMIN, PRINCIPAL | VIEW_USERS         |
| GET /users/:id              | SUPER_ADMIN, ADMIN, PRINCIPAL | VIEW_USERS         |
| PATCH /users/:id            | SUPER_ADMIN, ADMIN, PRINCIPAL | UPDATE_USERS       |
| DELETE /users/:id           | SUPER_ADMIN                   | DELETE_USERS       |
| PATCH /users/:id/password   | Any                           | UPDATE_USERS       |
| POST /users/:id/role        | SUPER_ADMIN, ADMIN            | MANAGE_ROLES       |
| POST /users/:id/permissions | SUPER_ADMIN, ADMIN            | MANAGE_PERMISSIONS |
| GET /users/:id/stats        | SUPER_ADMIN, ADMIN, PRINCIPAL | VIEW_USERS         |
| GET /users/me/profile       | Any                           | -                  |

---

## ✅ Validation Rules

### Create/Update User:

- `fullName`: Required (max 255 chars)
- `email`: Required, valid email format, unique
- `password`: Required on create (min 6 chars)
- `phone`: Optional (max 50 chars)
- `address`: Optional (max 500 chars)
- `status`: Must be enum (`Active`, `Inactive`, `Suspended`, `Pending`)
- `schoolId`: Optional, must exist in database
- `roleId`: Optional, must exist in database

### Change Password:

- `currentPassword`: Required
- `newPassword`: Required (min 6 chars)

### Assign Role:

- `roleId`: Required UUID, must exist

### Assign Permissions:

- `permissionIds`: Required array of UUIDs, all must exist

---

## 🎯 Features

### ✅ **Implemented:**

1. **Complete CRUD Operations**
2. **Role Management** - تعيين وتغيير الأدوار
3. **Permission Management** - إدارة الصلاحيات الفردية
4. **Password Management** - تغيير كلمة المرور بأمان
5. **Multi-tenancy** - ربط المستخدمين بالمدارس
6. **Pagination** - تقسيم القوائم إلى صفحات
7. **Search** - البحث في الاسم والبريد
8. **Filtering** - فلترة حسب الحالة، المدرسة، الدور
9. **Sorting** - الترتيب حسب أي حقل
10. **Soft Delete** - حذف آمن بدون فقد البيانات
11. **Statistics** - إحصائيات تفصيلية
12. **Security** - تشفير كلمات المرور، token versioning
13. **Swagger Documentation** - توثيق كامل

---

## 🧪 Testing

### 1. باستخدام Swagger:

افتح: `http://localhost:8000/api/docs`

### 2. باستخدام cURL:

**Login:**

```bash
curl -X POST http://localhost:8000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"superadmin@smartschool.com","password":"admin123"}'
```

**Get Users:**

```bash
curl -X GET "http://localhost:8000/api/v1/users?page=1&limit=10" \
  -H "Authorization: Bearer <YOUR_TOKEN>"
```

**Create User:**

```bash
curl -X POST http://localhost:8000/api/v1/users \
  -H "Authorization: Bearer <YOUR_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{
    "fullName": "Test User",
    "email": "test@example.com",
    "password": "Test123!"
  }'
```

---

## 📊 Database Relations

```
Users
├── Many-to-One → Roles
├── Many-to-One → Schools
├── One-to-Many → RefreshTokens
├── One-to-Many → UserPermissions
├── One-to-Many → Teachers
├── One-to-Many → Students
└── One-to-Many → Parents
```

---

## 🔄 Next Steps

بعد **Users Module**، يمكن البدء في:

1. ✅ **Academic Years Module** - السنوات الدراسية
2. ✅ **Grade Levels Module** - المستويات الدراسية
3. ✅ **Subjects Module** - المواد الدراسية
4. ✅ **Classes Module** - الفصول

---

## 📚 Related Documentation

- [Auth Module Guide](./05-AUTH_MODULE_GUIDE.md)
- [Schools Module](./10-SCHOOLS_MODULE.md)
- [Swagger Setup](./07-SWAGGER_SETUP.md)

---

**تم إنشاؤه بواسطة**: NestJS School Management System  
**التاريخ**: October 2025
