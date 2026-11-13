# 📚 Swagger API Documentation - دليل الاستخدام

## 🎯 نظرة عامة

تم إعداد **Swagger/OpenAPI** لتوفير documentation تفاعلي لجميع الـ APIs.

---

## 🔗 الوصول للـ Documentation

بعد تشغيل المشروع، افتح المتصفح:

```
http://localhost:8000/api/docs
```

---

## 🛠️ الميزات

### 1️⃣ تفاعلي (Interactive)

- ✅ اختبار الـ APIs مباشرة من المتصفح
- ✅ إرسال requests حقيقية
- ✅ رؤية الـ responses فوراً

### 2️⃣ Authentication

- ✅ دعم JWT Bearer Token
- ✅ زر "Authorize" للإدخال
- ✅ يُطبّق على جميع الـ protected routes

### 3️⃣ التنظيم

- ✅ APIs مُنظّمة حسب الـ Tags
- ✅ كل endpoint له:
  - الوصف
  - Parameters
  - Request body schema
  - Response examples
  - Status codes

---

## 🔐 كيفية اختبار Protected Routes

### 1. Login أولاً

```
POST /api/v1/auth/login
```

**Body:**

```json
{
  "email": "admin@school.com",
  "password": "password123"
}
```

**Response:**

```json
{
  "user": { ... },
  "accessToken": "eyJhbGciOiJIUzI1NiIs...",
  "refreshToken": "eyJhbGciOiJIUzI1NiIs..."
}
```

### 2. نسخ الـ Access Token

انسخ الـ `accessToken` من الـ response.

### 3. Authorize

1. اضغط على زر **"Authorize"** 🔓 (في الأعلى)
2. الصق الـ token في الحقل
3. اضغط **"Authorize"**
4. اضغط **"Close"**

### 4. اختبار Protected Endpoints

الآن يمكنك اختبار أي endpoint محمي:

- `GET /api/v1/auth/me`
- `POST /api/v1/auth/logout`
- ... إلخ

---

## 📋 مثال: اختبار Login

### في Swagger UI:

1. افتح **Authentication** section
2. اختر `POST /auth/login`
3. اضغط **"Try it out"**
4. عدّل الـ Request body:

```json
{
  "email": "admin@school.com",
  "password": "password123"
}
```

5. اضغط **"Execute"**
6. شاهد الـ Response:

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

## 🎨 تخصيص Swagger

### في `main.ts`:

```typescript
const config = new DocumentBuilder()
  .setTitle('Smart School Management System API')
  .setDescription('Comprehensive API for managing schools...')
  .setVersion('1.0')
  .addBearerAuth(
    {
      type: 'http',
      scheme: 'bearer',
      bearerFormat: 'JWT',
      name: 'JWT',
      description: 'Enter JWT token',
      in: 'header',
    },
    'JWT-auth',
  )
  .addTag('Authentication', 'User authentication and authorization')
  .addTag('Schools', 'School management')
  // ... المزيد من الـ tags
  .build();
```

---

## 🏷️ إضافة Swagger لـ Module جديد

### 1. في الـ Controller:

```typescript
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';

@ApiTags('Students') // اسم الـ Tag
@Controller('students')
export class StudentsController {
  @Get()
  @ApiBearerAuth() // يتطلب JWT
  @ApiOperation({ summary: 'Get all students' })
  @ApiResponse({ status: 200, description: 'Students retrieved successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  findAll() {
    // ...
  }
}
```

### 2. في الـ DTOs:

```typescript
import { ApiProperty } from '@nestjs/swagger';

export class CreateStudentDto {
  @ApiProperty({
    description: 'Student full name',
    example: 'Ahmed Ali',
  })
  @IsString()
  fullName: string;

  @ApiProperty({
    description: 'Student age',
    example: 15,
    minimum: 5,
    maximum: 18,
  })
  @IsNumber()
  age: number;
}
```

---

## 📝 Decorators المتاحة

| Decorator          | الاستخدام           |
| ------------------ | ------------------- |
| `@ApiTags()`       | تجميع الـ endpoints |
| `@ApiOperation()`  | وصف الـ endpoint    |
| `@ApiResponse()`   | وصف الـ response    |
| `@ApiBearerAuth()` | يتطلب JWT token     |
| `@ApiProperty()`   | وصف property في DTO |
| `@ApiParam()`      | وصف URL parameter   |
| `@ApiQuery()`      | وصف Query parameter |
| `@ApiBody()`       | وصف Request body    |
| `@ApiHeader()`     | وصف Header          |

---

## 🚀 Best Practices

### ✅ DO

```typescript
// استخدم أمثلة واقعية
@ApiProperty({
  example: 'admin@school.com',
  description: 'User email address',
})

// أضف وصف واضح
@ApiOperation({
  summary: 'Create new student',
  description: 'Creates a new student record in the school',
})

// حدد جميع الـ status codes
@ApiResponse({ status: 200, description: 'Success' })
@ApiResponse({ status: 400, description: 'Bad Request' })
@ApiResponse({ status: 401, description: 'Unauthorized' })
@ApiResponse({ status: 404, description: 'Not Found' })
```

### ❌ DON'T

```typescript
// لا تترك الـ decorators بدون معلومات
@ApiProperty() // ❌ بدون example أو description

// لا تنسى @ApiBearerAuth للـ protected routes
@Get()
findAll() {} // ❌ محمي لكن بدون documentation

// لا تستخدم descriptions غامضة
@ApiOperation({ summary: 'Do something' }) // ❌
```

---

## 🔧 إعدادات إضافية

### تغيير الـ Path:

```typescript
SwaggerModule.setup('docs', app, document); // بدلاً من 'api/docs'
```

### إضافة Server URLs:

```typescript
const config = new DocumentBuilder()
  .addServer('http://localhost:8000', 'Development')
  .addServer('https://api.school.com', 'Production')
  // ...
  .build();
```

### إضافة Contact Info:

```typescript
const config = new DocumentBuilder()
  .setContact('Support Team', 'https://school.com', 'support@school.com')
  // ...
  .build();
```

---

## 📊 Export Swagger JSON

للحصول على الـ OpenAPI JSON spec:

```
http://localhost:8000/api/docs-json
```

يمكنك استخدامه في:

- Postman
- Insomnia
- API testing tools
- Client SDK generation

---

## 🎯 الخلاصة

- ✅ Swagger جاهز على `/api/docs`
- ✅ Authentication باستخدام JWT Bearer
- ✅ Documentation تفاعلي لكل الـ APIs
- ✅ اختبار مباشر من المتصفح
- ✅ Organized بالـ Tags

**افتح http://localhost:8000/api/docs وجرّب! 🚀**
