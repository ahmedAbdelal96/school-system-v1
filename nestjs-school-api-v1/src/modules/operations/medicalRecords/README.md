# Medical Records Module (السجلات الطبية)

## نظرة عامة

يوفر موديول السجلات الطبية نظاماً شاملاً لإدارة السجلات الطبية للطلاب مع ضمان الخصوصية والأمان العالي. يدعم الموديول إدارة السجلات الطبية، البحث، الإحصائيات، ونظام الطوارئ.

## الميزات الرئيسية

### 🏥 إدارة السجلات الطبية

- إنشاء وتحديث وحذف السجلات الطبية
- تسجيل التشخيصات والعلاجات
- تتبع تاريخ الزيارات الطبية
- ربط السجلات بالطلاب والأطباء

### 🔍 البحث والتصفية المتقدمة

- البحث بالتشخيص أو العلاج
- فلترة حسب الطبيب أو التاريخ
- البحث في سجلات طالب محدد
- ترقيم النتائج (Pagination)

### 👨‍👩‍👧‍👦 إدارة الطلاب

- ملخص طبي شامل لطالب
- تتبع الأمراض المزمنة
- قائمة بالأدوية المستمرة
- معلومات الطوارئ

### 📊 الإحصائيات والتقارير

- إحصائيات شاملة للمدرسة
- أكثر الأمراض شيوعاً
- عدد الطلاب الذين لديهم سجلات طبية
- إحصائيات شهرية

### 🚨 نظام الطوارئ (قابل للتوسع)

- إطار لمعلومات الطوارئ
- إمكانية التوسع لنظام إشعارات الطوارئ

## هيكل قاعدة البيانات

### جدول `MedicalRecords`

```prisma
model MedicalRecords {
  id          String   @id @default(cuid())
  studentId   String
  schoolId    String
  diagnosis   String   // التشخيص
  treatment   String?  // العلاج
  doctorName  String?  // اسم الطبيب
  doctorNameAr String? // اسم الطبيب بالعربية
  date        DateTime @default(now()) // تاريخ الزيارة
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  // العلاقات
  students    Students @relation(fields: [studentId], references: [userId])
  schools     Schools  @relation(fields: [schoolId], references: [id])

  @@map("medical_records")
}
```

## الصلاحيات والأمان

### أدوار المستخدمين

- **Superadmin**: الوصول الكامل
- **ITSupport**: الوصول الكامل
- **Admin**: إدارة السجلات الطبية في مدرسته
- **Teacher**: قراءة السجلات الطبية لطلابه
- **Parent**: قراءة سجلات أطفاله فقط
- **Student**: قراءة سجلاته الخاصة
- **Staff**: قراءة محدودة حسب الدور

### الصلاحيات المطلوبة

- `medical:records:create` - إنشاء سجلات طبية
- `medical:records:read` - قراءة السجلات الطبية
- `medical:records:update` - تحديث السجلات الطبية
- `medical:records:delete` - حذف السجلات الطبية
- `medical:stats:read` - قراءة الإحصائيات
- `medical:emergency:read/write` - الوصول لمعلومات الطوارئ

## APIs المتاحة

### إدارة السجلات الطبية

#### إنشاء سجل طبي

```http
POST /medical/records
Authorization: Bearer <token>
Content-Type: application/json

{
  "studentId": "123e4567-e89b-12d3-a456-426614174000",
  "diagnosis": "Common Cold",
  "treatment": "Rest and hydration",
  "doctorName": "Dr. Sarah Ahmed",
  "doctorNameAr": "د. سارة أحمد",
  "date": "2025-11-22"
}
```

#### البحث في السجلات

```http
GET /medical/records?page=1&limit=10&search=cold&startDate=2025-01-01
Authorization: Bearer <token>
```

#### تحديث سجل طبي

```http
PUT /medical/records/{id}
Authorization: Bearer <token>
Content-Type: application/json

{
  "treatment": "Updated treatment plan",
  "doctorName": "Dr. John Smith"
}
```

#### حذف سجل طبي

```http
DELETE /medical/records/{id}
Authorization: Bearer <token>
```

### إدارة الطلاب

#### سجلات طالب محدد

```http
GET /medical/students/{studentId}/records
Authorization: Bearer <token>
```

#### ملخص طبي لطالب

```http
GET /medical/students/{studentId}/summary
Authorization: Bearer <token>
```

**Response:**

```json
{
  "studentId": "123e4567-e89b-12d3-a456-426614174000",
  "studentName": "أحمد محمد علي",
  "totalRecords": 8,
  "lastVisitDate": "2025-11-15T00:00:00Z",
  "chronicConditions": ["Asthma", "Allergies"],
  "currentMedications": ["Ventolin inhaler"],
  "emergencyInfo": {
    "bloodType": "A+",
    "allergies": ["Penicillin"],
    "emergencyContact": {
      "name": "Fatima Ahmed",
      "phone": "+966501234567",
      "relation": "Mother"
    }
  }
}
```

### APIs للوالدين

#### سجلات أطفال الوالد

```http
GET /medical/my-children/{childId}/records
Authorization: Bearer <token>
```

#### ملخص طبي لطفل الوالد

```http
GET /medical/my-children/{childId}/summary
Authorization: Bearer <token>
```

### الإحصائيات

#### إحصائيات المدرسة

```http
GET /medical/stats
Authorization: Bearer <token>
```

**Response:**

```json
{
  "totalRecords": 245,
  "studentsWithRecords": 89,
  "recordsThisMonth": 23,
  "commonDiagnoses": [
    { "diagnosis": "Common Cold", "count": 45 },
    { "diagnosis": "Headache", "count": 32 },
    { "diagnosis": "Stomach Pain", "count": 28 }
  ],
  "emergencyCases": 5
}
```

### نظام الطوارئ (مستقبلي)

#### معلومات طوارئ طالب

```http
GET /medical/emergency/{studentId}
Authorization: Bearer <token>
```

#### إنشاء بلاغ طوارئ

```http
POST /medical/emergency
Authorization: Bearer <token>
Content-Type: application/json

{
  "studentId": "123e4567-e89b-12d3-a456-426614174000",
  "emergencyType": "Medical Emergency",
  "description": "Student fainted in class",
  "location": "Classroom 5A",
  "priority": "High"
}
```

## معالجة الأخطاء

### رموز الحالة الشائعة

- `200` - نجح الطلب
- `201` - تم إنشاء المورد بنجاح
- `204` - تم حذف المورد بنجاح
- `400` - بيانات غير صحيحة
- `401` - غير مصرح
- `403` - محظور (لا توجد صلاحية)
- `404` - المورد غير موجود
- `500` - خطأ داخلي في الخادم

### أنواع الأخطاء

```json
{
  "statusCode": 400,
  "message": "Invalid student ID or student does not belong to this school",
  "error": "Bad Request"
}
```

## اعتبارات الأمان

### خصوصية البيانات

- البيانات الطبية محمية بشدة
- الوصول محدود حسب الأدوار
- تسجيل جميع العمليات الحساسة
- الامتثال لقوانين حماية البيانات

### التحقق من الهوية

- التحقق من ملكية الطالب للوالدين
- التحقق من انتماء الطالب للمدرسة
- التحقق من صلاحيات المستخدم

## الاعتماديات

### الموديولات المطلوبة

- `PrismaModule` - قاعدة البيانات
- `LoggerModule` - التسجيل
- `AuthModule` - المصادقة والصلاحيات

### الجداول المرتبطة

- `Students` - جدول الطلاب
- `Schools` - جدول المدارس
- `Users` - جدول المستخدمين

## التوسعات المستقبلية

### نظام الطوارئ المتقدم

- إشعارات فورية للحالات الطارئة
- معلومات الاتصال الطارئة
- تاريخ المطاعيم
- معلومات التأمين الصحي

### التكامل مع الأنظمة الخارجية

- تكامل مع أنظمة المستشفيات
- تكامل مع تطبيقات الرعاية الصحية
- واجهات مع أجهزة القياس الطبي

### التقارير المتقدمة

- تقارير الصحة العامة
- تحليلات الانتشار المرضي
- تقارير الامتثال الطبي

## الاختبار

### اختبارات الوحدة

```bash
npm run test medical-records.service.spec.ts
```

### اختبارات التكامل

```bash
npm run test:e2e medical-records
```

## المساهمة

### إضافة ميزات جديدة

1. إضافة الـ DTOs المطلوبة
2. تحديث الخدمة بالمنطق الجديد
3. إضافة endpoints في المتحكم
4. تحديث التوثيق
5. كتابة الاختبارات

### إضافة صلاحيات جديدة

1. تحديث enum الصلاحيات
2. إضافة التحقق في المتحكم
3. تحديث قاعدة البيانات

## الدعم والمساعدة

لأي استفسارات أو مشاكل في الموديول، يرجى مراجعة:

- [وثائق API الكاملة](../../docs/api/README.md)
- [دليل المطور](../../docs/developer-guide/README.md)
- [معايير الترميز](../../docs/coding-standards/README.md)
