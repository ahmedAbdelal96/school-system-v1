# Audit Logs Module Documentation

## نظرة عامة (Overview)

موديول سجلات المراجعة (Audit Logs) هو نظام شامل لتتبع وتسجيل جميع العمليات الحساسة في النظام التعليمي. يوفر تتبعاً كاملاً للتغييرات مع إمكانيات بحث وتصفية متقدمة، وهو ضروري للامتثال القانوني والأمان.

## المميزات الرئيسية (Key Features)

### ✅ تسجيل شامل للعمليات

- تسجيل جميع العمليات الحساسة تلقائياً
- تتبع التغييرات التفصيلية (قبل وبعد)
- معلومات المستخدم والوقت والموقع

### ✅ أنواع العمليات المدعومة

- **CREATE**: إنشاء سجلات جديدة
- **UPDATE**: تحديث البيانات الموجودة
- **DELETE**: حذف السجلات
- **READ**: قراءة البيانات الحساسة
- **LOGIN/LOGOUT**: عمليات تسجيل الدخول
- **EXPORT/IMPORT**: عمليات التصدير والاستيراد

### ✅ البحث والتصفية المتقدمة

- البحث بالتاريخ والمستخدم والكيان
- تصفية حسب نوع العملية أو الكيان
- بحث نصي في التفاصيل والتغييرات

### ✅ الإحصائيات والتقارير

- إحصائيات شاملة عن النشاط
- تقارير الأكثر نشاطاً (مستخدمين، كيانات، عمليات)
- تصدير البيانات للتحليل

### ✅ الأمان والامتثال

- صلاحيات محددة للوصول للسجلات
- تشفير البيانات الحساسة
- احتفاظ بالسجلات لفترات محددة

## هيكل قاعدة البيانات (Database Schema)

```prisma
model AuditLogs {
  id          String   @id @default(uuid())
  schoolId    String?
  userId      String?
  action      String   // CREATE, UPDATE, DELETE, READ, LOGIN, LOGOUT, EXPORT, IMPORT
  entity      String   // USER, STUDENT, TEACHER, GRADE, EXAM, ATTENDANCE, etc.
  entityId    String   // ID of the modified entity
  oldValues   String?  // JSON string of old values
  newValues   String?  // JSON string of new values
  ipAddress   String?
  userAgent   String?
  timestamp   DateTime @default(now())
  metadata    String?  // JSON string of additional data

  // Relations
  users      Users?    @relation(fields: [userId], references: [id])
  schools    Schools?  @relation(fields: [schoolId], references: [id])

  @@index([schoolId, timestamp])
  @@index([userId, timestamp])
  @@index([entity, entityId])
  @@index([action, timestamp])
  @@map("auditLogs")
}
```

## Enums المستخدمة

### AuditAction

```typescript
enum AuditAction {
  CREATE = 'CREATE',
  UPDATE = 'UPDATE',
  DELETE = 'DELETE',
  READ = 'READ',
  LOGIN = 'LOGIN',
  LOGOUT = 'LOGOUT',
  EXPORT = 'EXPORT',
  IMPORT = 'IMPORT',
}
```

### AuditEntity

```typescript
enum AuditEntity {
  USER = 'USER',
  STUDENT = 'STUDENT',
  TEACHER = 'TEACHER',
  PARENT = 'PARENT',
  SCHOOL = 'SCHOOL',
  GRADE = 'GRADE',
  EXAM = 'EXAM',
  HOMEWORK = 'HOMEWORK',
  ATTENDANCE = 'ATTENDANCE',
  ACTIVITY = 'ACTIVITY',
  MEDICAL_RECORD = 'MEDICAL_RECORD',
  LIBRARY_BOOK = 'LIBRARY_BOOK',
  TRANSPORT = 'TRANSPORT',
  NOTIFICATION = 'NOTIFICATION',
  ANNOUNCEMENT = 'ANNOUNCEMENT',
  TIMETABLE = 'TIMETABLE',
  PERMISSION = 'PERMISSION',
  ROLE = 'ROLE',
}
```

## APIs المتاحة

### البحث في سجلات المراجعة

#### 1. البحث في السجلات

```http
GET /audit-logs?page=1&limit=10&action=UPDATE&entity=STUDENT&startDate=2025-01-01&endDate=2025-12-31
Authorization: Bearer {token}
```

**المعلمات المتاحة:**

- `page`: رقم الصفحة (افتراضي: 1)
- `limit`: عدد العناصر في الصفحة (افتراضي: 10)
- `action`: نوع العملية (CREATE, UPDATE, DELETE, READ, etc.)
- `entity`: نوع الكيان (USER, STUDENT, GRADE, etc.)
- `entityId`: معرف الكيان المحدد
- `userId`: معرف المستخدم
- `startDate`: تاريخ البداية (YYYY-MM-DD)
- `endDate`: تاريخ النهاية (YYYY-MM-DD)
- `search`: بحث نصي في التفاصيل
- `ipAddress`: عنوان IP
- `includeChanges`: تضمين التغييرات التفصيلية (true/false)

#### 2. تفاصيل سجل محدد

```http
GET /audit-logs/{id}
Authorization: Bearer {token}
```

#### 3. إحصائيات السجلات

```http
GET /audit-logs/stats/overview
Authorization: Bearer {token}
```

**استجابة الإحصائيات:**

```json
{
  "totalLogs": 1250,
  "logsLast24Hours": 45,
  "logsLast7Days": 312,
  "logsLast30Days": 1250,
  "topActions": [
    { "action": "UPDATE", "count": 450 },
    { "action": "CREATE", "count": 320 }
  ],
  "topEntities": [
    { "entity": "STUDENT", "count": 380 },
    { "entity": "GRADE", "count": 245 }
  ],
  "activeUsers": [
    {
      "userId": "123e4567-e89b-12d3-a456-426614174000",
      "userName": "أحمد محمد",
      "actionCount": 45
    }
  ]
}
```

#### 4. تصدير السجلات

```http
GET /audit-logs/export/data?startDate=2025-01-01&endDate=2025-12-31
Authorization: Bearer {token}
```

### APIs الإدارية (للمشرفين فقط)

#### 5. جميع السجلات في النظام

```http
GET /audit-logs/admin/all?page=1&limit=10&schoolId={schoolId}
Authorization: Bearer {token} // Superadmin or ITSupport only
```

#### 6. إحصائيات شاملة

```http
GET /audit-logs/admin/stats/global
Authorization: Bearer {token} // Superadmin or ITSupport only
```

#### 7. تصدير جميع السجلات

```http
GET /audit-logs/admin/export/all?startDate=2025-01-01
Authorization: Bearer {token} // Superadmin or ITSupport only
```

## استخدامات سجلات المراجعة

### 🔍 **التحقيق في الحوادث الأمنية**

```typescript
// البحث عن جميع عمليات تسجيل الدخول الفاشلة
const failedLogins = await auditLogsService.findAuditLogs({
  action: AuditAction.LOGIN,
  entity: AuditEntity.USER,
  startDate: '2025-01-01',
  endDate: '2025-01-31',
  // يمكن إضافة فلاتر إضافية
});
```

### 📊 **تتبع تغييرات البيانات الحساسة**

```typescript
// تتبع جميع التغييرات على درجات الطلاب
const gradeChanges = await auditLogsService.findAuditLogs({
  entity: AuditEntity.GRADE,
  action: AuditAction.UPDATE,
  includeChanges: true,
});
```

### 👤 **مراقبة نشاط المستخدمين**

```typescript
// عرض نشاط مستخدم محدد
const userActivity = await auditLogsService.findAuditLogs({
  userId: 'user-id-here',
  startDate: '2025-01-01',
  limit: 50,
});
```

### 🔒 **الكشف عن الوصول غير المصرح به**

```typescript
// البحث عن قراءات مشبوهة لبيانات حساسة
const suspiciousReads = await auditLogsService.findAuditLogs({
  action: AuditAction.READ,
  entity: AuditEntity.MEDICAL_RECORD,
  ipAddress: 'suspicious-ip',
});
```

## تكامل مع الموديولز الأخرى

### 🔗 **التسجيل التلقائي**

يمكن لأي موديول استخدام `AuditLogsService` لتسجيل العمليات:

```typescript
// في GradesService
async updateGrade(gradeId: string, updateData: any, userId: string, schoolId: string) {
  // جلب البيانات القديمة
  const oldGrade = await this.prisma.grades.findUnique({ where: { id: gradeId } });

  // تحديث البيانات
  const updatedGrade = await this.prisma.grades.update({
    where: { id: gradeId },
    data: updateData,
  });

  // تسجيل العملية في سجل المراجعة
  await this.auditLogsService.logGradeAction(
    userId,
    schoolId,
    AuditAction.UPDATE,
    gradeId,
    oldGrade,
    updatedGrade,
    // ipAddress, userAgent من الـ request
  );

  return updatedGrade;
}
```

### 🎯 **نقاط التكامل المقترحة**

#### في AuthService:

```typescript
// تسجيل الدخول والخروج
await this.auditLogsService.logUserAction(
  userId,
  schoolId,
  AuditAction.LOGIN,
  AuditEntity.USER,
  userId,
);
```

#### في StudentsService:

```typescript
// أي تعديل على بيانات الطالب
await this.auditLogsService.logStudentAction(
  userId,
  schoolId,
  AuditAction.UPDATE,
  studentId,
  oldData,
  newData,
);
```

#### في MedicalRecordsService:

```typescript
// الوصول للسجلات الطبية (عالي الحساسية)
await this.auditLogsService.logUserAction(
  userId,
  schoolId,
  AuditAction.READ,
  AuditEntity.MEDICAL_RECORD,
  recordId,
);
```

## الأمان والصلاحيات

### الصلاحيات المطلوبة

#### للمستخدمين العاديين:

- `audit:read`: قراءة السجلات الخاصة بمدرستهم
- `audit:stats:read`: قراءة الإحصائيات
- `audit:export`: تصدير السجلات

#### للمشرفين (Superadmin/ITSupport):

- جميع الصلاحيات السابقة
- الوصول لجميع السجلات في النظام
- إحصائيات شاملة
- تصدير جميع البيانات

### تشفير البيانات الحساسة

```typescript
// تشفير البيانات الحساسة قبل التخزين
const encryptedOldValues = await this.encryptionService.encrypt(JSON.stringify(oldValues));

await this.auditLogsService.createAuditLog({
  oldValues: encryptedOldValues,
  // ... باقي البيانات
});
```

## أداء وتحسينات

### 📈 **الفهرسة (Indexing)**

```sql
-- فهارس للبحث السريع
CREATE INDEX idx_audit_logs_school_timestamp ON auditLogs(schoolId, timestamp);
CREATE INDEX idx_audit_logs_user_timestamp ON auditLogs(userId, timestamp);
CREATE INDEX idx_audit_logs_entity_entityId ON auditLogs(entity, entityId);
CREATE INDEX idx_audit_logs_action_timestamp ON auditLogs(action, timestamp);
```

### 🗂️ **أرشفة السجلات القديمة**

```typescript
// تنظيف السجلات القديمة تلقائياً
const deletedCount = await this.auditLogsService.cleanupOldLogs(365); // سنة واحدة
```

### 📊 **التجميع والإحصائيات**

```typescript
// حساب الإحصائيات يومياً
const dailyStats = await this.prisma.auditLogs.groupBy({
  by: ["date_trunc('day', timestamp)"],
  _count: { id: true },
  where: { timestamp: { gte: startOfDay } },
});
```

## الامتثال القانوني

### 📋 **GDPR Compliance**

- **Right to Access**: المستخدمون يمكنهم رؤية بياناتهم
- **Right to Erasure**: حذف بيانات المستخدم عند الطلب
- **Data Portability**: تصدير البيانات بتنسيق قابل للقراءة

### 🏛️ **SOX Compliance**

- **Audit Trail**: تتبع شامل للتغييرات المالية
- **Non-repudiation**: عدم إمكانية إنكار العمليات
- **Data Integrity**: ضمان عدم تغيير السجلات

### 🏥 **HIPAA Compliance** (للسجلات الطبية)

- **Access Logging**: تسجيل كل وصول للبيانات الطبية
- **Audit Controls**: مراجعة منتظمة للسجلات
- **Emergency Access**: تتبع الوصول في حالات الطوارئ

## اختبار وتشخيص الأخطاء

### 🧪 **اختبارات الوحدة**

```typescript
describe('AuditLogsService', () => {
  it('should create audit log', async () => {
    const createDto = {
      userId: 'user-1',
      schoolId: 'school-1',
      action: AuditAction.UPDATE,
      entity: AuditEntity.STUDENT,
      entityId: 'student-1',
    };

    await service.createAuditLog(createDto);
    // تحقق من حفظ السجل
  });
});
```

### 🔍 **تشخيص الأخطاء الشائعة**

#### خطأ: "Audit log not found"

```typescript
// التحقق من صحة المعرف
const log = await this.auditLogsService.findAuditLogById(logId, schoolId);
if (!log) {
  throw new NotFoundException('Audit log not found');
}
```

#### خطأ: "Permission denied"

```typescript
// التحقق من الصلاحيات قبل الوصول
if (!user.permissions.includes('audit:read')) {
  throw new ForbiddenException('Insufficient permissions');
}
```

## التوسع المستقبلي

### 🔮 **المميزات المخططة**

#### **Real-time Monitoring**

```typescript
// مراقبة فورية للأنشطة المشبوهة
this.websocketGateway.emit('audit-alert', {
  type: 'SUSPICIOUS_ACTIVITY',
  details: suspiciousLog,
});
```

#### **AI-powered Anomaly Detection**

```typescript
// كشف الأنماط الشاذة باستخدام الذكاء الاصطناعي
const anomalies = await this.aiService.detectAnomalies(auditLogs);
```

#### **Automated Compliance Reports**

```typescript
// تقارير امتثال تلقائية
const complianceReport = await this.reportsService.generateComplianceReport({
  period: 'monthly',
  standards: ['GDPR', 'SOX', 'HIPAA'],
});
```

#### **Blockchain Integration**

```typescript
// تخزين السجلات في blockchain للأمان القصوى
await this.blockchainService.storeAuditLog(immutableLog);
```

## الخلاصة

موديول Audit Logs هو العمود الفقري للأمان والامتثال في النظام التعليمي. يوفر:

- ✅ **تتبع شامل** لجميع العمليات الحساسة
- ✅ **بحث وتصفية متقدمة** للتحقيقات
- ✅ **إحصائيات وتقارير** للرصد والمراجعة
- ✅ **امتثال قانوني** للمعايير الدولية
- ✅ **أمان متقدم** مع تشفير البيانات
- ✅ **أداء محسّن** مع فهرسة ذكية

الاستثمار في نظام مراجعة قوي يحمي المؤسسة التعليمية من المخاطر ويضمن الشفافية والمساءلة.
