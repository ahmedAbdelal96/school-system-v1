# 📋 دليل استخدام Logger Module

## 🎯 نظرة عامة

الـ Logger Module يوفر نظام تسجيل مركزي ومتقدم باستخدام **Winston** مع:

- ✅ تسجيل يومي بملفات منفصلة (Daily Rotation)
- ✅ مستويات مختلفة: `error`, `warn`, `info`, `debug`
- ✅ ضغط تلقائي للملفات القديمة
- ✅ حذف تلقائي بعد فترة محددة
- ✅ Context-based logging لتتبع المصدر

---

## 📂 هيكل ملفات الـ Logs

```
logs/
├── combined-2025-10-06.log      # جميع الـ logs (info, warn, error)
├── error-2025-10-06.log         # الأخطاء فقط
├── debug-2025-10-06.log         # Debug logs (development only)
├── exceptions-2025-10-06.log    # Uncaught exceptions
└── rejections-2025-10-06.log    # Unhandled promise rejections
```

---

## 🚀 كيفية الاستخدام

### 1️⃣ في Controllers

```typescript
import { Controller, Get } from '@nestjs/common';
import { AppLoggerService } from '../logger/logger.service';

@Controller('users')
export class UsersController {
  constructor(private readonly logger: AppLoggerService) {
    // تحديد الـ context للـ logs
    this.logger.setContext('UsersController');
  }

  @Get()
  async findAll() {
    this.logger.log('Fetching all users');

    try {
      // ... your code
      this.logger.log('Successfully fetched 10 users');
    } catch (error) {
      this.logger.error('Failed to fetch users', error.stack);
      throw error;
    }
  }
}
```

---

### 2️⃣ في Services

```typescript
import { Injectable } from '@nestjs/common';
import { AppLoggerService } from '../logger/logger.service';

@Injectable()
export class AuthService {
  constructor(private readonly logger: AppLoggerService) {
    this.logger.setContext('AuthService');
  }

  async login(email: string, schoolId: string) {
    this.logger.auth('User attempting login', null, schoolId);

    // ... authentication logic

    this.logger.auth('User logged in successfully', userId, schoolId);
  }
}
```

---

### 3️⃣ في Database Services

```typescript
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma/prisma.service';
import { AppLoggerService } from '../logger/logger.service';

@Injectable()
export class StudentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: AppLoggerService,
  ) {
    this.logger.setContext('StudentService');
  }

  async findById(id: string) {
    const startTime = Date.now();

    const student = await this.prisma.students.findUnique({
      where: { id },
    });

    const duration = Date.now() - startTime;
    this.logger.query(`SELECT * FROM students WHERE id = '${id}'`, duration);

    return student;
  }
}
```

---

### 4️⃣ في Middlewares

```typescript
import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { AppLoggerService } from '../logger/logger.service';

@Injectable()
export class HttpLoggerMiddleware implements NestMiddleware {
  constructor(private readonly logger: AppLoggerService) {
    this.logger.setContext('HTTP');
  }

  use(req: Request, res: Response, next: NextFunction) {
    const startTime = Date.now();

    res.on('finish', () => {
      const duration = Date.now() - startTime;
      this.logger.http(`${req.method} ${req.url}`, {
        statusCode: res.statusCode,
        duration: `${duration}ms`,
        userAgent: req.get('user-agent'),
      });
    });

    next();
  }
}
```

---

## 📊 مستويات الـ Logging

| المستوى | الاستخدام                 | مثال                                      |
| ------- | ------------------------- | ----------------------------------------- |
| `error` | أخطاء حرجة تحتاج تدخل     | فشل الاتصال بالداتابيز، أخطاء غير متوقعة  |
| `warn`  | تحذيرات مهمة              | محاولة دخول خاطئة، استخدام API deprecated |
| `info`  | معلومات عامة عن سير العمل | تسجيل دخول، إنشاء سجل جديد                |
| `debug` | معلومات تفصيلية للتطوير   | Query details، متغيرات داخلية             |
| `http`  | طلبات HTTP                | Request/Response logs                     |

---

## 🎨 أمثلة متقدمة

### تسجيل مع Metadata

```typescript
this.logger.log('User registered', {
  userId: user.id,
  email: user.email,
  schoolId: user.schoolId,
  role: user.role,
});
```

### تسجيل الأخطاء مع Stack Trace

```typescript
try {
  // risky operation
} catch (error) {
  this.logger.error(
    `Failed to process payment for order ${orderId}`,
    error.stack,
    'PaymentService',
  );
}
```

### تسجيل Database Queries

```typescript
const startTime = Date.now();
const result = await this.prisma.students.findMany();
const duration = Date.now() - startTime;

this.logger.query('SELECT * FROM students', duration);
```

### تسجيل Authentication Events

```typescript
// Login attempt
this.logger.auth('Login attempt', null, schoolId);

// Successful login
this.logger.auth('Login successful', userId, schoolId);

// Failed login
this.logger.auth('Login failed: invalid credentials', null, schoolId);
```

---

## ⚙️ الإعدادات (Environment Variables)

```env
# مستوى الـ logging (error, warn, info, debug)
LOG_LEVEL=info

# مجلد الـ logs
LOG_DIR=logs

# البيئة (development, production)
NODE_ENV=development
```

---

## 🔧 تخصيص الـ Logger

### إنشاء Logger مخصص لكل Module

```typescript
import { Module } from '@nestjs/common';
import { AppLoggerService } from '../logger/logger.service';

@Module({
  providers: [
    {
      provide: 'AUTH_LOGGER',
      useFactory: () => {
        const logger = new AppLoggerService('AuthModule');
        return logger;
      },
    },
  ],
})
export class AuthModule {}
```

---

## 📝 Best Practices

### ✅ DO

```typescript
// استخدم Context واضح
this.logger.setContext('UserService');

// سجّل العمليات المهمة
this.logger.log('User created successfully');

// سجّل الأخطاء مع stack trace
this.logger.error('Database connection failed', error.stack);

// استخدم metadata للمعلومات الإضافية
this.logger.log('Payment processed', { orderId, amount });
```

### ❌ DON'T

```typescript
// لا تسجّل معلومات حساسة
this.logger.log(`User password: ${password}`); // ❌

// لا تسجّل في loops كثيرة
users.forEach((user) => {
  this.logger.log(`Processing user ${user.id}`); // ❌ (يسبب بطء)
});

// لا تستخدم console.log مباشرة
console.log('Hello'); // ❌ استخدم logger بدلاً منه
```

---

## 🎯 الخلاصة

الـ Logger Module جاهز للاستخدام في:

- ✅ تتبع سير العمل في التطبيق
- ✅ تسجيل الأخطاء والتحذيرات
- ✅ مراقبة الأداء (Database queries, HTTP requests)
- ✅ Debugging في Development
- ✅ Audit trail للعمليات الحساسة

**الملفات تُحفظ تلقائياً وتُضغط وتُحذف بعد الفترة المحددة!** 🚀
