# Activities Module Documentation

## نظرة عامة (Overview)

موديول الأنشطة اللامنهجية في نظام إدارة المدارس، يدير دورة حياة الأنشطة الرياضية والفنية والثقافية والاجتماعية. يوفر إدارة شاملة للتسجيل، الحضور، التقييمات، والمشرفين.

## المميزات الرئيسية (Key Features)

### ✅ إدارة الأنشطة

- إنشاء وتحديث وحذف الأنشطة
- تصنيف الأنشطة (رياضي، فني، ثقافي، إلخ)
- تحديد الحد الأقصى للمشاركين
- إدارة حالات الأنشطة (نشط، غير نشط، مكتمل)

### ✅ إدارة المشرفين

- تعيين معلمين كمشرفين على الأنشطة
- إدارة أدوار المشرفين (رئيسي، مساعد، مدرب، إلخ)

### ✅ نظام التسجيل

- تسجيل الطلاب في الأنشطة
- إدارة قوائم الانتظار
- إلغاء التسجيل

### ✅ تتبع الحضور

- تسجيل حضور الطلاب في جلسات الأنشطة
- إحصائيات الحضور والغياب
- تقارير الحضور التفصيلية

### ✅ نظام التقييمات

- تقييم الأنشطة من قبل الطلاب (1-5 نجوم)
- تعليقات وملاحظات
- إحصائيات الرضا

### ✅ الإحصائيات والتقارير

- إحصائيات شاملة عن الأنشطة
- تقارير النشاط الشائعة
- متوسط التقييمات والحضور

## هيكل قاعدة البيانات (Database Schema)

```prisma
model Activities {
  id                    String                  @id @default(uuid())
  schoolId              String
  name                  String                  @db.VarChar(255)
  nameAr                String?                 @default("") @db.VarChar(255)
  description           String?
  category              String?                 @db.VarChar(100)
  location              String?                 @db.VarChar(255)
  startDate             DateTime?               @db.Date
  endDate               DateTime?               @db.Date
  maxParticipants       Int?                    @default(30)
  currentParticipants   Int                     @default(0)
  status                ActivityStatus          @default(Active)
  createdAt             DateTime                @default(now())
  updatedAt             DateTime                @updatedAt

  // Relations
  activityAttendance    ActivityAttendance[]
  activityFeedback      ActivityFeedback[]
  activityRegistrations ActivityRegistrations[]
  activitySupervisors   ActivitySupervisors[]
}

model ActivitySupervisors {
  id         String      @id @default(uuid())
  activityId String?
  schoolId   String?
  teacherId  String?
  role       String?     @default("supervisor")
  createdAt  DateTime?   @default(now())
  updatedAt  DateTime?   @default(now())
}

model ActivityRegistrations {
  id           String      @id @default(uuid())
  activityId   String?
  schoolId     String?
  studentId    String?
  registeredAt DateTime?   @default(now())
  status       String?     @default("registered")
  createdAt    DateTime?   @default(now())
  updatedAt    DateTime?   @default(now())
}

model ActivityAttendance {
  id         String            @id @default(uuid())
  activityId String?
  schoolId   String?
  studentId  String?
  date       DateTime          @db.Date
  status     AttendanceStatus?
  createdAt  DateTime?         @default(now())
  updatedAt  DateTime?         @default(now())
}

model ActivityFeedback {
  id          String      @id @default(uuid())
  activityId  String?
  schoolId    String?
  studentId   String?
  submittedBy String?
  feedback    String?
  rating      Int?
  submittedAt DateTime?   @default(now())
  createdAt   DateTime?   @default(now())
  updatedAt   DateTime?   @default(now())
}
```

## Enums المستخدمة

### ActivityStatus

```typescript
enum ActivityStatus {
  Active = 'Active',
  Inactive = 'Inactive',
  Completed = 'Completed',
}
```

### ActivityCategory

```typescript
enum ActivityCategory {
  Sports = 'Sports',
  Arts = 'Arts',
  Science = 'Science',
  Cultural = 'Cultural',
  Music = 'Music',
  Drama = 'Drama',
  Academic = 'Academic',
  Social = 'Social',
  Other = 'Other',
}
```

### SupervisorRole

```typescript
enum SupervisorRole {
  HeadSupervisor = 'Head Supervisor',
  AssistantSupervisor = 'Assistant Supervisor',
  Coach = 'Coach',
  Instructor = 'Instructor',
  Coordinator = 'Coordinator',
}
```

## APIs المتاحة

### إدارة الأنشطة (Activities Management)

#### 1. إنشاء نشاط جديد

```http
POST /activities
Authorization: Bearer {token}
Content-Type: application/json

{
  "name": "Football Club",
  "nameAr": "نادي كرة القدم",
  "description": "Weekly football training and matches",
  "category": "Sports",
  "location": "School Football Field",
  "startDate": "2025-01-15",
  "endDate": "2025-06-15",
  "maxParticipants": 25,
  "status": "Active"
}
```

#### 2. البحث في الأنشطة

```http
GET /activities?page=1&limit=10&category=Sports&status=Active&search=football
Authorization: Bearer {token}
```

#### 3. تفاصيل نشاط محدد

```http
GET /activities/{id}?includeSupervisors=true&includeRegistrations=true&includeStats=true
Authorization: Bearer {token}
```

#### 4. تحديث نشاط

```http
PUT /activities/{id}
Authorization: Bearer {token}
Content-Type: application/json

{
  "name": "Advanced Football Club",
  "maxParticipants": 30
}
```

#### 5. حذف نشاط

```http
DELETE /activities/{id}
Authorization: Bearer {token}
```

### إدارة المشرفين (Supervisors Management)

#### 6. إضافة مشرف

```http
POST /activities/{id}/supervisors
Authorization: Bearer {token}
Content-Type: application/json

{
  "teacherId": "123e4567-e89b-12d3-a456-426614174000",
  "role": "Head Coach"
}
```

#### 7. إزالة مشرف

```http
DELETE /activities/{id}/supervisors/{teacherId}
Authorization: Bearer {token}
```

### نظام التسجيل (Registration System)

#### 8. تسجيل طالب

```http
POST /activities/{id}/registrations
Authorization: Bearer {token}
Content-Type: application/json

{
  "studentId": "123e4567-e89b-12d3-a456-426614174000"
}
```

#### 9. إلغاء تسجيل طالب

```http
DELETE /activities/{id}/registrations/{studentId}
Authorization: Bearer {token}
```

### تتبع الحضور (Attendance Tracking)

#### 10. تسجيل حضور

```http
POST /activities/{id}/attendance
Authorization: Bearer {token}
Content-Type: application/json

{
  "studentId": "123e4567-e89b-12d3-a456-426614174000",
  "date": "2025-01-15",
  "status": "Present"
}
```

### نظام التقييمات (Feedback System)

#### 11. إرسال تقييم

```http
POST /activities/{id}/feedback
Authorization: Bearer {token}
Content-Type: application/json

{
  "studentId": "123e4567-e89b-12d3-a456-426614174000",
  "rating": 5,
  "feedback": "Great activity! Really enjoyed the training sessions."
}
```

### APIs الاستعلامية (Query APIs)

#### 12. تسجيلات النشاط

```http
GET /activities/{id}/registrations?page=1&limit=10
Authorization: Bearer {token}
```

#### 13. حضور النشاط

```http
GET /activities/{id}/attendance?page=1&limit=10&startDate=2025-01-01&endDate=2025-12-31
Authorization: Bearer {token}
```

#### 14. تغذية راجعة النشاط

```http
GET /activities/{id}/feedback?page=1&limit=10&minRating=4
Authorization: Bearer {token}
```

### APIs الطلاب (Student APIs)

#### 15. أنشطتي المسجلة

```http
GET /activities/student/{studentId}/registrations
Authorization: Bearer {token}
```

#### 16. حضوري في الأنشطة

```http
GET /activities/student/{studentId}/attendance
Authorization: Bearer {token}
```

### APIs الإدارية (Admin APIs)

#### 17. إحصائيات الأنشطة

```http
GET /activities/stats/overview
Authorization: Bearer {token}
```

#### 18. جميع التسجيلات

```http
GET /activities/registrations/all?page=1&limit=10&activityId={activityId}
Authorization: Bearer {token}
```

#### 19. جميع سجلات الحضور

```http
GET /activities/attendance/all?page=1&limit=10&startDate=2025-01-01
Authorization: Bearer {token}
```

#### 20. جميع التغذية الراجعة

```http
GET /activities/feedback/all?page=1&limit=10&minRating=3
Authorization: Bearer {token}
```

## أمثلة الاستخدام (Usage Examples)

### إنشاء نشاط رياضي

```typescript
const newActivity = await activitiesService.createActivity(
  {
    name: 'Basketball Club',
    nameAr: 'نادي كرة السلة',
    description: 'Weekly basketball training sessions',
    category: 'Sports',
    location: 'School Basketball Court',
    startDate: '2025-02-01',
    endDate: '2025-05-31',
    maxParticipants: 20,
    status: 'Active',
  },
  schoolId,
);
```

### تسجيل طالب في نشاط

```typescript
const registration = await activitiesService.registerStudent(
  activityId,
  {
    studentId: studentId,
  },
  schoolId,
);
```

### تسجيل حضور جماعي

```typescript
const attendance = await activitiesService.markAttendance(
  activityId,
  {
    studentId: studentId,
    date: '2025-01-15',
    status: 'Present',
  },
  schoolId,
);
```

### الحصول على إحصائيات النشاط

```typescript
const stats = await activitiesService.getActivityStats(schoolId);
// Returns: {
//   totalActivities: 25,
//   activeActivities: 20,
//   totalRegistrations: 450,
//   averageParticipantsPerActivity: 18,
//   popularCategories: [...],
//   averageRating: 4.2
// }
```

## الأمان والصلاحيات (Security & Permissions)

### الصلاحيات المطلوبة

#### إدارة الأنشطة

- `activities:create` - إنشاء أنشطة جديدة
- `activities:read` - قراءة بيانات الأنشطة
- `activities:update` - تحديث الأنشطة
- `activities:delete` - حذف الأنشطة

#### إدارة المشرفين

- `activities:supervisors:create` - إضافة مشرفين
- `activities:supervisors:delete` - إزالة مشرفين

#### إدارة التسجيلات

- `activities:registrations:create` - تسجيل الطلاب
- `activities:registrations:read` - قراءة التسجيلات
- `activities:registrations:delete` - إلغاء التسجيلات

#### إدارة الحضور

- `activities:attendance:create` - تسجيل الحضور
- `activities:attendance:read` - قراءة سجلات الحضور

#### إدارة التقييمات

- `activities:feedback:create` - إرسال التقييمات
- `activities:feedback:read` - قراءة التقييمات

#### الإحصائيات

- `activities:stats:read` - قراءة الإحصائيات

### الأدوار المسموحة

- **Superadmin**: جميع الصلاحيات
- **ITSupport**: جميع الصلاحيات
- **Admin**: إدارة الأنشطة والمشرفين والتسجيلات والحضور
- **Teacher**: قراءة الأنشطة، إدارة الأنشطة المشرف عليها، تسجيل الحضور
- **Student**: قراءة الأنشطة، التسجيل في الأنشطة، إرسال التقييمات
- **Parent**: قراءة الأنشطة الخاصة بأبنائهم، رؤية الحضور والتسجيلات

## التحقق من صحة البيانات (Validation)

### CreateActivityDto

```typescript
{
  name: string;           // مطلوب، أقصى 255 حرف
  nameAr?: string;        // اختياري، أقصى 255 حرف
  description?: string;   // اختياري، نص طويل
  category?: string;      // اختياري، أقصى 100 حرف
  location?: string;      // اختياري، أقصى 255 حرف
  startDate?: string;     // اختياري، تنسيق ISO date
  endDate?: string;       // اختياري، تنسيق ISO date
  maxParticipants?: number; // اختياري، أكبر من 0
  status?: ActivityStatus; // اختياري، من enum ActivityStatus
}
```

### CreateActivityRegistrationDto

```typescript
{
  studentId: string; // مطلوب، UUID صالح
}
```

### CreateActivityAttendanceDto

```typescript
{
  studentId: string; // مطلوب، UUID صالح
  date: string; // مطلوب، تنسيق ISO date
  status: string; // مطلوب، حالة الحضور
}
```

### CreateActivityFeedbackDto

```typescript
{
  studentId: string; // مطلوب، UUID صالح
  rating?: number;   // اختياري، 1-5
  feedback?: string; // اختياري، نص التعليق
}
```

## معالجة الأخطاء (Error Handling)

### رموز الخطأ الشائعة

#### 400 Bad Request

- `Student is already registered for this activity` - الطالب مسجل مسبقاً
- `Activity is at maximum capacity` - النشاط ممتلئ
- `Invalid student ID or student does not belong to this school` - طالب غير صالح

#### 403 Forbidden

- `Insufficient permissions` - صلاحيات غير كافية

#### 404 Not Found

- `Activity not found` - النشاط غير موجود
- `Student not found` - الطالب غير موجود
- `Registration not found` - التسجيل غير موجود

#### 409 Conflict

- `Teacher is already a supervisor for this activity` - المعلم مشرف مسبقاً

## التوسع المستقبلي (Future Enhancements)

### مميزات مخططة

- **إشعارات تلقائية**: إشعارات للتسجيلات الجديدة والحضور
- **جدولة الأنشطة**: جدولة دورية للأنشطة الأسبوعية
- **التقييم التلقائي**: حساب التقييمات والحضور تلقائياً
- **التكامل مع التقويم**: ربط الأنشطة بالتقويم المدرسي
- **الصور والوسائط**: إضافة صور وفيديوهات للأنشطة
- **الرسائل الجماعية**: إرسال رسائل للمشاركين في النشاط
- **التقارير المتقدمة**: تقارير تفصيلية مع رسوم بيانية

### تحسينات الأداء

- **التخزين المؤقت**: تخزين إحصائيات الأنشطة مؤقتاً
- **فهرسة قاعدة البيانات**: فهارس إضافية للاستعلامات السريعة
- **معالجة مجمعة**: معالجة عمليات الحضور والتسجيل المجمعة

## الاختبار (Testing)

### اختبارات الوحدة (Unit Tests)

```bash
npm run test -- src/modules/engagement/activities/activities.service.spec.ts
```

### اختبارات التكامل (Integration Tests)

```bash
npm run test:e2e -- --grep "Activities"
```

### تغطية الاختبارات (Test Coverage)

```bash
npm run test:cov -- --collectCoverageFrom="src/modules/engagement/activities/**/*.{ts,js}"
```

## التوثيق الإضافي (Additional Documentation)

- [API Documentation](./api-docs.md) - توثيق تفصيلي لجميع endpoints
- [Database Migrations](./migrations.md) - تغييرات قاعدة البيانات
- [Testing Guide](./testing.md) - دليل الاختبارات والتأكد من الجودة
- [Deployment Guide](./deployment.md) - دليل النشر والتكوين

---

## المساهمة (Contributing)

يرجى اتباع إرشادات المساهمة في المشروع الرئيسي والتأكد من:

1. كتابة اختبارات لأي كود جديد
2. تحديث التوثيق عند إضافة مميزات جديدة
3. اتباع معايير الترميز المحددة
4. الحصول على موافقة مراجع الكود

## الدعم (Support)

للدعم الفني أو الاستفسارات، يرجى التواصل مع:

- **فريق التطوير**: dev-team@school.com
- **دعم المستخدمين**: support@school.com
- **التوثيق**: docs.school.com/activities-module
