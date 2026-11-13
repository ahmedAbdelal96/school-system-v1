# 🚀 Quick Start Guide - دليل البدء السريع

## ⚡ ابدأ في 5 دقائق!

---

## 📋 المتطلبات

- ✅ Node.js 18+ مثبّت
- ✅ PostgreSQL مثبّت ويعمل
- ✅ npm أو yarn

---

## 1️⃣ Clone & Install

```bash
# Clone المشروع
cd nestjs-school-api-v1

# تثبيت Dependencies
npm install
```

---

## 2️⃣ Database Setup

### إنشاء Database:

```sql
CREATE DATABASE smart_school_system;
```

### إنشاء `.env` file:

```bash
# نسخ من الـ example
cp .env.example .env
```

### تعديل `.env`:

```env
# Database
DATABASE_URL="postgresql://user:password@localhost:5432/smart_school_system"

# JWT Secrets (غيّرها!)
JWT_ACCESS_SECRET=your_super_secret_access_key_change_this
JWT_REFRESH_SECRET=your_super_secret_refresh_key_change_this
JWT_ACCESS_EXPIRY=15m
JWT_REFRESH_EXPIRY=7d

# App
PORT=8000
NODE_ENV=development
API_PREFIX=api/v1
```

---

## 3️⃣ Run Migrations

```bash
# تشغيل migrations
npx prisma migrate dev

# (اختياري) فتح Prisma Studio
npx prisma studio --port 5555
```

---

## 4️⃣ Start Development Server

```bash
npm run start:dev
```

**✅ Done! المشروع يعمل الآن على:**

- 🚀 API: `http://localhost:8000`
- 📚 Swagger: `http://localhost:8000/api/docs`
- 📊 Prisma Studio: `http://localhost:5555` (إذا شغّلته)

---

## 5️⃣ Test the API

### في Swagger UI:

1. افتح: `http://localhost:8000/api/docs`
2. جرّب `POST /api/v1/auth/login`
3. استخدم الـ token في الـ endpoints الأخرى

### أو باستخدام curl:

```bash
# Health Check
curl http://localhost:8000

# Login (غيّر البيانات حسب الـ database)
curl -X POST http://localhost:8000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "admin@school.com",
    "password": "password123"
  }'
```

---

## 📁 هيكل المشروع

```
nestjs-school-api-v1/
├── docs/                    # 📚 Documentation
├── prisma/                  # 🗄️ Database Schema & Migrations
├── src/
│   ├── modules/
│   │   └── auth/           # 🔐 Authentication Module
│   ├── database/           # 🏗️ Prisma Services
│   ├── logger/             # 📝 Winston Logger
│   ├── config/             # ⚙️ Configuration
│   └── common/             # 🛠️ Shared Resources
├── logs/                    # 📊 Log Files (auto-generated)
└── .env                     # ⚙️ Environment Variables
```

---

## 🔥 Scripts المفيدة

```bash
# Development
npm run start:dev          # تشغيل مع hot reload

# Build
npm run build              # بناء للـ production
npm run start:prod         # تشغيل الـ production build

# Testing
npm run test               # unit tests
npm run test:e2e           # e2e tests
npm run test:cov           # test coverage

# Database
npx prisma studio          # Prisma GUI
npx prisma migrate dev     # تشغيل migrations
npx prisma generate        # تحديث Prisma Client

# Code Quality
npm run format             # format code
npm run lint               # lint code
```

---

## 🔐 إنشاء User للاختبار

### 1. باستخدام Prisma Studio:

```bash
npx prisma studio --port 5555
```

1. افتح `http://localhost:5555`
2. اذهب لجدول `Users`
3. أنشئ user جديد:
   - `email`: `admin@school.com`
   - `passwordHash`: استخدم bcrypt لتشفير `password123`
   - `roleId`: اختر role من جدول `Roles`

### 2. أو باستخدام Script:

```typescript
// scripts/create-admin.ts
import * as bcrypt from 'bcrypt';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash('password123', 10);

  const admin = await prisma.users.create({
    data: {
      email: 'admin@school.com',
      fullName: 'Super Admin',
      passwordHash,
      status: 'Active',
      // ... باقي الحقول
    },
  });

  console.log('Admin created:', admin);
}

main();
```

---

## 📚 Next Steps

### 1. اقرأ الـ Documentation

- 📖 [`docs/README.md`](./README.md) - فهرس كامل
- 🔐 [`docs/05-AUTH_MODULE_GUIDE.md`](./05-AUTH_MODULE_GUIDE.md) - Auth Guide
- 📚 [`docs/07-SWAGGER_SETUP.md`](./07-SWAGGER_SETUP.md) - Swagger Guide

### 2. جرّب الـ APIs

- افتح Swagger UI
- اختبر Authentication
- جرّب Protected Routes

### 3. ابدأ التطوير

- أنشئ Module جديد
- أضف DTOs و Validation
- أضف Swagger Documentation

---

## 🆘 مشاكل شائعة

### ❌ "Database connection failed"

```bash
# تأكد من:
1. PostgreSQL يعمل
2. DATABASE_URL صحيح في .env
3. Database موجود
```

### ❌ "Prisma Client not generated"

```bash
npx prisma generate
```

### ❌ "Port already in use"

```bash
# غيّر PORT في .env
PORT=3001
```

### ❌ "JWT token invalid"

```bash
# تأكد من:
1. JWT secrets في .env صحيحة
2. الـ token لم ينتهي
3. استخدمت نفس الـ secrets في Login
```

---

## 💡 Tips

### 🔐 Security

- غيّر JWT secrets في production
- استخدم strong passwords
- فعّل HTTPS في production

### 📝 Development

- استخدم Swagger لاختبار الـ APIs
- راجع الـ logs في مجلد `logs/`
- استخدم Prisma Studio للتعامل مع البيانات

### 🚀 Performance

- فعّل Redis للـ caching (قريباً)
- استخدم indexes في Prisma Schema
- راقب الـ query performance

---

## ✅ Checklist

قبل البدء في التطوير:

- [ ] ✅ المشروع يعمل على `http://localhost:8000`
- [ ] ✅ Swagger يفتح على `http://localhost:8000/api/docs`
- [ ] ✅ Database migrations تعمل
- [ ] ✅ Login API يعمل
- [ ] ✅ Protected routes تطلب authentication
- [ ] ✅ Logger يسجل في مجلد `logs/`

---

**🎉 مبروك! أنت جاهز للتطوير!**

اقرأ [`docs/README.md`](./README.md) للمزيد من التفاصيل.
