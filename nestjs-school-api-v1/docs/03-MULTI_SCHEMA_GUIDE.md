# 🏫 Multi-Schema School System Guide

## 📊 نظام Multi-Tenancy - كل مدرسة Schema منفصل

### 🎯 كيف يعمل النظام؟

```
PostgreSQL Database
│
├── public schema (مشترك)
│   └── Schools (جدول المدارس المسجلة)
│
├── school_001 (مدرسة 1)
│   ├── Users
│   ├── Students
│   ├── Teachers
│   ├── Classes
│   └── ... (كل الجداول)
│
├── school_002 (مدرسة 2)
│   ├── Users
│   ├── Students
│   └── ...
│
└── school_xxx ...
```

---

## ⚙️ كيفية الاستخدام

### 1️⃣ تسجيل مدرسة جديدة

```typescript
// src/modules/platform/schools/schools.service.ts

async createSchool(dto: CreateSchoolDto) {
  // 1. إنشاء المدرسة في public schema
  const school = await this.prisma.schools.create({
    data: {
      name: dto.name,
      schemaName: `school_${generateId()}`,
      status: 'ACTIVE',
    },
  });

  // 2. إنشاء schema خاص بالمدرسة
  await this.schemaManager.createSchoolSchema(school.id);

  return school;
}
```

### 2️⃣ الوصول لبيانات مدرسة محددة

```typescript
// src/modules/people/students/students.service.ts

async findAll(schoolId: string) {
  // الحصول على Prisma Client خاص بالمدرسة
  const prisma = this.schemaManager.getClientForSchool(schoolId);

  // الآن كل الاستعلامات تكون في schema المدرسة
  const students = await prisma.students.findMany({
    include: {
      user: true,
      class: true,
    },
  });

  return students;
}
```

### 3️⃣ الاستخدام في Controller

```typescript
// src/modules/people/students/students.controller.ts

@Controller('students')
@UseGuards(JwtAuthGuard)
export class StudentsController {
  constructor(private studentsService: StudentsService) {}

  @Get()
  async findAll(@SchoolId() schoolId: string) {
    // schoolId يأتي من JWT token
    return this.studentsService.findAll(schoolId);
  }
}
```

---

## 🔐 نظام Authentication

### JWT Token Payload

```typescript
{
  userId: "uuid",
  schoolId: "school-uuid", // مهم! يحدد schema المدرسة
  role: "ADMIN",
  permissions: ["students:read", "students:create"]
}
```

### تسجيل الدخول

```typescript
// يتم تضمين schoolId في الـ token
const payload = {
  userId: user.id,
  schoolId: user.schoolId,
  role: user.role.name,
};

const accessToken = this.jwtService.sign(payload);
```

---

## 📝 الخطوات المكتملة حتى الآن

✅ 1. إنشاء المشروع وتثبيت Dependencies
✅ 2. إعداد Configuration (env, database, jwt, redis, email)
✅ 3. إعداد Prisma Schema بدون multi-schema directives
✅ 4. إنشاء PrismaService (للاتصال الأساسي)
✅ 5. إنشاء SchemaManagerService (لإدارة schemas المدارس)
✅ 6. إعداد PrismaModule كـ Global Module
✅ 7. إعداد ConfigModule
✅ 8. توليد Prisma Client

---

## 🚀 الخطوات القادمة

### المرحلة التالية: Auth Module + Logger + Error Handling

1. **Logger Module (Winston)**
   - Structured logging
   - Daily rotate files
   - Context-based logging

2. **Exception Filters**
   - Global error handling
   - Prisma error transformation
   - User-friendly error messages

3. **Auth Module**
   - JWT Strategy (Access + Refresh)
   - Guards (JwtAuthGuard, RolesGuard, PermissionsGuard)
   - Decorators (@CurrentUser, @SchoolId, @Roles)
   - Login, Register, Refresh endpoints

---

## 📊 مثال عملي: سير العمل الكامل

### 1. مدرسة جديدة تسجل

```typescript
POST /api/v1/schools/register
{
  "name": "Elite International School",
  "email": "admin@elite.edu",
  "phone": "+201234567890"
}

// الخلفية:
// 1. إنشاء سجل في Schools (public schema)
// 2. إنشاء schema جديد: school_abc123
// 3. تطبيق migrations على schema الجديد
// 4. seed بيانات أولية (roles, permissions)
```

### 2. Admin المدرسة يسجل دخول

```typescript
POST /api/v1/auth/login
{
  "email": "admin@elite.edu",
  "password": "SecurePass123"
}

Response:
{
  "accessToken": "eyJhbGciOiJIUzI1NiIs...",
  "refreshToken": "...",
  "user": {
    "id": "user-uuid",
    "schoolId": "school-abc123", // ← مهم
    "role": "ADMIN"
  }
}
```

### 3. Admin يضيف طالب جديد

```typescript
POST /api/v1/students
Headers: {
  Authorization: "Bearer eyJhbGciOiJIUzI1NiIs..."
}
Body: {
  "name": "Ahmed Ali",
  "email": "ahmed@student.elite.edu",
  "gradeLevel": "Grade 10"
}

// الخلفية:
// 1. Middleware يستخرج schoolId من JWT
// 2. SchemaManager يختار schema_abc123
// 3. Prisma Client يكتب في schema_abc123.students
```

---

## 🔒 الأمان والعزل

### ✅ المميزات

1. **عزل كامل للبيانات**
   - كل مدرسة في schema منفصل
   - مستحيل الوصول لبيانات مدرسة أخرى عن طريق الخطأ

2. **أداء أفضل**
   - Indexes مستقلة لكل مدرسة
   - Queries أسرع (tables أصغر)

3. **Backup سهل**
   - يمكن backup كل مدرسة بشكل منفصل
   - استرجاع بيانات مدرسة واحدة بدون التأثير على الباقي

4. **Scalability**
   - يمكن نقل schema مدرسة لـ database منفصل لاحقًا
   - توزيع الحمل بسهولة

---

## 🛠️ Database Setup

### إنشاء .env

```env
DATABASE_URL="postgresql://username:password@localhost:5432/school_system_db?schema=public"
SHADOW_DATABASE_URL="postgresql://username:password@localhost:5432/school_system_shadow"
```

### إنشاء Database

```bash
# PostgreSQL
CREATE DATABASE school_system_db;

# أو استخدام Docker
docker run --name postgres-school \
  -e POSTGRES_PASSWORD=yourpassword \
  -e POSTGRES_DB=school_system_db \
  -p 5432:5432 \
  -d postgres:15-alpine
```

### تطبيق Migrations

```bash
# Migration أول مرة (ينشئ public schema)
npx prisma migrate dev --name init

# Generate Prisma Client
npx prisma generate
```

---

## 📖 API Documentation

سيتم توليدها تلقائيًا باستخدام Swagger على:

```
http://localhost:3000/api/docs
```

---

## ⚡ Performance Tips

1. **Connection Pooling**

   ```typescript
   // في PrismaService
   new PrismaClient({
     datasources: {
       db: {
         url: process.env.DATABASE_URL,
       },
     },
     // Connection pool settings
     log: ['query', 'error'],
   });
   ```

2. **Caching**
   - استخدام Redis لـ frequently accessed data
   - Cache schema list
   - Cache school info

3. **Indexes**
   - الـ schema الحالي يحتوي على indexes محسنة
   - راجع `@@index` في schema.prisma

---

## 🧪 Testing

```bash
# Unit Tests
npm run test

# E2E Tests
npm run test:e2e

# Coverage
npm run test:cov
```

---

## 🚀 Running the Project

```bash
# Development
npm run start:dev

# Production
npm run build
npm run start:prod

# Debug
npm run start:debug
```

---

## 📞 Support

For issues or questions, check:

- `DATABASE_MODULES_GUIDE.md` - شرح الجداول والعلاقات
- `NESTJS_PROJECT_ROADMAP.md` - خطة البناء الكاملة
- `ENV_SETUP.md` - إعداد المتغيرات

---

**Happy Coding! 🎉**
