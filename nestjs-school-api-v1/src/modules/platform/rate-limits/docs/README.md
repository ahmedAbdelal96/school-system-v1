# Rate Limits Module

## نظرة عامة

موديول **Rate Limits** هو نظام أمان متقدم للتحكم في معدل الطلبات التي يمكن للمستخدمين أو التطبيقات إرسالها خلال فترة زمنية محددة. يحمي النظام من الهجمات الآلية، الإفراط في الاستخدام، والحمل الزائد على الخادم.

## المميزات الرئيسية

### 🎯 **أنواع Rate Limiting المختلفة**

- **User-Based**: تحديد معدل الطلبات لكل مستخدم
- **IP-Based**: تحديد معدل الطلبات لكل عنوان IP
- **Endpoint-Based**: تحديد معدل مختلف لكل نقطة نهاية
- **School-Based**: تحديد معدل لكل مدرسة

### 📊 **إدارة شاملة**

- إنشاء وتعديل وحذف سياسات Rate Limiting
- مراقبة حالة الطلبات في الوقت الفعلي
- إحصائيات مفصلة عن الاستخدام والانتهاكات
- تكامل مع نظام السجلات للمراقبة

### 🔧 **مرونة عالية**

- نوافذ زمنية متعددة (ثواني، دقائق، ساعات، أيام)
- حدود قابلة للتخصيص لكل نوع
- إعدادات تلقائية للأنواع الجديدة
- إعادة تعيين تلقائية للعدادات

## الجداول المطلوبة

### جدول RateLimits

```prisma
model RateLimits {
  id          String   @id @default(uuid())
  type        RateLimitType
  key         String   @unique
  limit       Int
  window      String   // "1m", "1h", "1d"
  current     Int      @default(0)
  resetAt     DateTime
  description String?
  schoolId    String?  @db.Uuid
  isActive    Boolean  @default(true)
  isDeleted   Boolean  @default(false)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  school      Schools? @relation(fields: [schoolId], references: [id])
}

enum RateLimitType {
  USER
  IP
  ENDPOINT
  SCHOOL
}
```

## APIs المتاحة

### 📝 **إدارة السياسات**

- `POST /rate-limits` - إنشاء سياسة جديدة
- `GET /rate-limits` - قائمة السياسات مع التصفية
- `GET /rate-limits/:id` - تفاصيل سياسة محددة
- `PATCH /rate-limits/:id` - تحديث سياسة
- `DELETE /rate-limits/:id` - حذف سياسة

### 📊 **المراقبة والإحصائيات**

- `GET /rate-limits/status/:key` - حالة محددة
- `GET /rate-limits/stats/overview` - إحصائيات شاملة

## أمثلة الاستخدام

### إنشاء سياسة Rate Limiting

```json
POST /api/v1/rate-limits
{
  "type": "USER",
  "key": "user:123e4567-e89b-12d3-a456-426614174000",
  "limit": 100,
  "window": "1h",
  "description": "API rate limit for regular users",
  "schoolId": "123e4567-e89b-12d3-a456-426614174000"
}
```

### التحقق من حالة Rate Limit

```json
GET /api/v1/rate-limits/status/user:123e4567-e89b-12d3-a456-426614174000
{
  "id": "123e4567-e89b-12d3-a456-426614174000",
  "key": "user:123e4567-e89b-12d3-a456-426614174000",
  "current": 45,
  "limit": 100,
  "remaining": 55,
  "resetIn": 1800,
  "resetAt": "2025-11-24T13:00:00.000Z",
  "isExceeded": false
}
```

### عرض الإحصائيات

```json
GET /api/v1/rate-limits/stats/overview
{
  "totalActive": 150,
  "byType": {
    "USER": 50,
    "IP": 30,
    "ENDPOINT": 40,
    "SCHOOL": 30
  },
  "exceededLastHour": 12,
  "topHitLimits": [...]
}
```

## تكامل مع النظام

### مع نظام المصادقة (Auth)

```typescript
// في Guard أو Interceptor
const allowed = await rateLimitsService.checkLimit(`user:${user.id}`, RateLimitType.USER);

if (!allowed) {
  throw new HttpException('Too many requests', 429);
}
```

### مع نظام السجلات (Audit Logs)

```typescript
// تسجيل الانتهاكات
await auditLogService.log({
  action: 'RATE_LIMIT_EXCEEDED',
  category: 'SECURITY',
  resourceType: 'API_REQUEST',
  resourceId: requestId,
  details: {
    endpoint,
    userId: user?.id,
    ip,
    limitType,
  },
});
```

### مع نظام الإشعارات

```typescript
// إشعار المشرفين عند الانتهاكات المتكررة
await notificationsService.send({
  type: 'SECURITY_ALERT',
  title: 'Rate Limit Violations',
  message: `Multiple rate limit violations from IP: ${ip}`,
  recipients: ['admins'],
});
```

## الأمان والحماية

### 🛡️ **الحماية من الهجمات**

- **DDoS Protection**: منع الهجمات الموزعة
- **Brute Force Protection**: حماية من محاولات التخمين
- **API Abuse Prevention**: منع الإفراط في استخدام API

### 📈 **تحسين الأداء**

- **Load Balancing**: توزيع الحمل العادل
- **Resource Protection**: حماية موارد الخادم
- **Cost Control**: تقليل تكاليف الاستضافة

## الصلاحيات المطلوبة

| الصلاحية           | الوصف                      | الأدوار المسموحة      |
| ------------------ | -------------------------- | --------------------- |
| CREATE_RATE_LIMITS | إنشاء سياسات Rate Limiting | Superadmin, ITSupport |
| VIEW_RATE_LIMITS   | عرض السياسات والإحصائيات   | Superadmin, ITSupport |
| UPDATE_RATE_LIMITS | تحديث السياسات             | Superadmin, ITSupport |
| DELETE_RATE_LIMITS | حذف السياسات               | Superadmin, ITSupport |

## أفضل الممارسات

### 📋 **تكوين الحدود**

- **Authentication Endpoints**: 5 محاولات كل 15 دقيقة
- **API Endpoints**: 100-1000 طلب كل ساعة حسب النوع
- **File Uploads**: 10-50 رفع ملف كل ساعة
- **Reports**: 20-50 تقرير كل ساعة

### 🔍 **المراقبة المستمرة**

- مراجعة الإحصائيات يومياً
- إعداد تنبيهات للانتهاكات العالية
- تعديل الحدود حسب الاستخدام الفعلي

### ⚡ **التحسين المستمر**

- تحليل أنماط الاستخدام
- تعديل الحدود حسب النمو
- إضافة أنواع جديدة من التحديد حسب الحاجة

## الخطوات التالية

1. **إنشاء الجداول في قاعدة البيانات**
2. **تطوير Rate Limit Guard للتطبيق التلقائي**
3. **إضافة Rate Limiting للموديولات الموجودة**
4. **إعداد التنبيهات والمراقبة**
5. **اختبار شامل للنظام**

---

**Rate Limits Module** - نظام أمان متقدم لحماية التطبيق وتحسين الأداء 🚀
