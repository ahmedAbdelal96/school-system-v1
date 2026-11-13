# 🏫 Schools Module Documentation

دليل شامل لاستخدام **Schools Module** في النظام.

---

## 📋 نظرة عامة

**Schools Module** هو أول module في النظام المسؤول عن إدارة المدارس. يوفر APIs كاملة لـ CRUD operations مع:

- ✅ Pagination & Filtering
- ✅ Search functionality
- ✅ Soft Delete
- ✅ Authorization (Role-based)
- ✅ Swagger Documentation
- ✅ Statistics & Analytics

---

## 🏗️ الهيكل

```
src/modules/platform/schools/
├── dto/
│   ├── create-school.dto.ts      # DTO لإنشاء مدرسة
│   ├── update-school.dto.ts      # DTO لتحديث مدرسة
│   ├── query-schools.dto.ts      # DTO للبحث والفلترة
│   └── index.ts
├── entities/
│   └── school.entity.ts          # Entity للـ Response
├── schools.controller.ts         # Controller (Endpoints)
├── schools.service.ts            # Service (Business Logic)
└── schools.module.ts             # Module Configuration
```

---

## 🚀 API Endpoints

### 1️⃣ **إنشاء مدرسة جديدة**

**Endpoint:** `POST /api/v1/schools`

**Authorization:** Super Admin only

**Request Body:**

```json
{
  "name": "International School of Cairo",
  "nameAr": "المدرسة الدولية بالقاهرة",
  "type": "Private",
  "address": "123 Nile St, Cairo, Egypt",
  "phone": "+20212345678",
  "email": "info@iscairo.edu.eg",
  "website": "https://iscairo.edu.eg",
  "status": "Active",
  "establishedDate": "2010-09-01"
}
```

**Response:** `201 Created`

```json
{
  "id": "123e4567-e89b-12d3-a456-426614174000",
  "name": "International School of Cairo",
  "nameAr": "المدرسة الدولية بالقاهرة",
  "type": "Private",
  "address": "123 Nile St, Cairo, Egypt",
  "phone": "+20212345678",
  "email": "info@iscairo.edu.eg",
  "website": "https://iscairo.edu.eg",
  "status": "Active",
  "createdAt": "2024-01-01T00:00:00.000Z",
  "updatedAt": "2024-01-01T00:00:00.000Z"
}
```

---

### 2️⃣ **الحصول على قائمة المدارس**

**Endpoint:** `GET /api/v1/schools`

**Authorization:** Super Admin, Admin, Principal

**Query Parameters:**

- `page` (number, optional): رقم الصفحة (default: 1)
- `limit` (number, optional): عدد العناصر (default: 10, max: 100)
- `search` (string, optional): البحث في الاسم
- `status` (enum, optional): `Active`, `Inactive`, `Suspended`
- `type` (string, optional): نوع المدرسة
- `sortBy` (string, optional): `name`, `nameAr`, `createdAt`, `updatedAt`
- `sortOrder` (string, optional): `asc`, `desc`

**Example:**

```
GET /api/v1/schools?page=1&limit=10&search=International&status=Active&sortBy=name&sortOrder=asc
```

**Response:** `200 OK`

```json
{
  "data": [
    {
      "id": "123e4567-e89b-12d3-a456-426614174000",
      "name": "International School of Cairo",
      "nameAr": "المدرسة الدولية بالقاهرة",
      "status": "Active",
      "createdAt": "2024-01-01T00:00:00.000Z"
    }
  ],
  "meta": {
    "total": 1,
    "page": 1,
    "limit": 10,
    "totalPages": 1,
    "hasNextPage": false,
    "hasPreviousPage": false
  }
}
```

---

### 3️⃣ **الحصول على مدرسة واحدة**

**Endpoint:** `GET /api/v1/schools/:id`

**Authorization:** Super Admin, Admin, Principal

**Response:** `200 OK`

```json
{
  "id": "123e4567-e89b-12d3-a456-426614174000",
  "name": "International School of Cairo",
  "nameAr": "المدرسة الدولية بالقاهرة",
  "type": "Private",
  "address": "123 Nile St, Cairo, Egypt",
  "phone": "+20212345678",
  "email": "info@iscairo.edu.eg",
  "website": "https://iscairo.edu.eg",
  "status": "Active",
  "createdAt": "2024-01-01T00:00:00.000Z",
  "updatedAt": "2024-01-01T00:00:00.000Z"
}
```

---

### 4️⃣ **تحديث مدرسة**

**Endpoint:** `PATCH /api/v1/schools/:id`

**Authorization:** Super Admin only

**Request Body:** (جميع الحقول اختيارية)

```json
{
  "name": "New School Name",
  "status": "Suspended"
}
```

**Response:** `200 OK` (نفس structure الـ school)

---

### 5️⃣ **حذف مدرسة (Soft Delete)**

**Endpoint:** `DELETE /api/v1/schools/:id`

**Authorization:** Super Admin only

**Response:** `200 OK`

```json
{
  "message": "School deactivated successfully"
}
```

**ملاحظة:** المدرسة لا تُحذف فعلياً، بل يتم تغيير حالتها إلى `Inactive`.

---

### 6️⃣ **إحصائيات المدرسة**

**Endpoint:** `GET /api/v1/schools/:id/stats`

**Authorization:** Super Admin, Admin, Principal

**Response:** `200 OK`

```json
{
  "schoolId": "123e4567-e89b-12d3-a456-426614174000",
  "stats": {
    "totalStudents": 360,
    "totalTeachers": 20,
    "totalClasses": 24,
    "totalUsers": 400
  }
}
```

---

## 🔐 Authorization

### Roles:

- **Super Admin**: كل الصلاحيات (Create, Read, Update, Delete)
- **Admin/Principal**: Read only (View schools and stats)

### Headers Required:

```
Authorization: Bearer <access_token>
```

---

## ✅ Validation Rules

### Create/Update:

- `name`: Required (max 255 chars)
- `nameAr`: Required (max 255 chars)
- `email`: Must be valid email
- `website`: Must be valid URL
- `phone`: Max 50 chars
- `address`: Max 500 chars
- `status`: Must be enum (`Active`, `Inactive`, `Suspended`)

---

## 🎯 Features

### ✅ **Implemented:**

1. **CRUD Operations**
   - Create, Read, Update, Delete (Soft)
2. **Pagination**
   - Configurable page size (1-100)
3. **Search**
   - Search in name and nameAr
4. **Filtering**
   - By status and type
5. **Sorting**
   - By multiple fields (name, date, etc.)
6. **Statistics**
   - Real-time counts for students, teachers, classes
7. **Soft Delete**
   - Schools are deactivated, not permanently deleted
8. **Validation**
   - Full DTO validation with class-validator
9. **Documentation**
   - Complete Swagger/OpenAPI docs
10. **Authorization**
    - Role-based access control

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

**Get Schools:**

```bash
curl -X GET http://localhost:8000/api/v1/schools \
  -H "Authorization: Bearer <YOUR_TOKEN>"
```

**Create School:**

```bash
curl -X POST http://localhost:8000/api/v1/schools \
  -H "Authorization: Bearer <YOUR_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "New School",
    "nameAr": "مدرسة جديدة"
  }'
```

---

## 📊 Database Schema

```prisma
model Schools {
  id              String        @id @default(uuid()) @db.Uuid
  name            String        @db.VarChar(255)
  nameAr          String?       @db.VarChar(255)
  type            String?       @db.VarChar(100)
  address         String?       @db.VarChar(500)
  phone           String?       @db.VarChar(50)
  email           String?       @db.VarChar(255)
  website         String?       @db.VarChar(255)
  status          SchoolStatus?
  createdAt       DateTime?     @default(now())
  updatedAt       DateTime?     @default(now())

  // Relations
  users           Users[]
  students        Students[]
  teachers        Teachers[]
  classes         Classes[]
}
```

---

## 🔄 Next Steps

بعد **Schools Module**، الـ Modules القادمة:

1. ✅ **Users Module** - إدارة المستخدمين
2. ✅ **Grade Levels Module** - المستويات الدراسية
3. ✅ **Classes Module** - الفصول
4. ✅ **Students Module** - الطلاب
5. ✅ **Teachers Module** - المعلمين

---

## 📚 Related Documentation

- [Auth Module Guide](./05-AUTH_MODULE_GUIDE.md)
- [Swagger Setup](./07-SWAGGER_SETUP.md)
- [Quick Start](./08-QUICK_START.md)

---

**تم إنشاؤه بواسطة**: NestJS School Management System  
**التاريخ**: October 2025
