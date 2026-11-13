# Notifications Module

## Overview

نظام إشعارات متقدم لإرسال التنبيهات والإعلانات للمستخدمين في الوقت الفعلي مع دعم القوالب القابلة للإعادة.

## Features

- إرسال إشعارات فردية وجماعية
- جدولة الإشعارات للمستقبل
- أولويات متعددة (Low, Medium, High, Urgent)
- أنواع متعددة (System, Academic, Attendance, Payment, Activity, Message, Announcement, Alert)
- قنوات متعددة (Push, Email, SMS)
- تتبع حالة القراءة والإرسال
- إدارة الإشعارات حسب المدرسة
- قوالب إشعارات ذكية مع متغيرات قابلة للاستبدال
- دعم اللغات المتعددة (عربي/إنجليزي)

## API Endpoints

### User Endpoints

- `GET /notifications` - قائمة إشعارات المستخدم
- `GET /notifications/unread-count` - عدد الإشعارات غير المقروءة
- `PUT /notifications/:id/read` - تحديد إشعار كمقروء
- `PUT /notifications/mark-all-read` - تحديد الكل كمقروء
- `DELETE /notifications/:id` - حذف إشعار

### Admin Endpoints

- `POST /notifications/send` - إرسال إشعار لمستخدم
- `POST /notifications/bulk-send` - إرسال إشعار جماعي
- `POST /notifications/schedule` - جدولة إشعار
- `POST /notifications/test` - إرسال إشعار تجريبي

### Template Management

- `POST /notifications/templates` - إنشاء قالب جديد
- `GET /notifications/templates` - قائمة القوالب
- `GET /notifications/templates/:id` - قالب محدد
- `PUT /notifications/templates/:id` - تحديث قالب
- `DELETE /notifications/templates/:id` - حذف قالب
- `POST /notifications/templates/:id/send` - إرسال من قالب

## Permissions

- `notifications:read` - قراءة الإشعارات
- `notifications:send` - إرسال الإشعارات
- `notifications:manage` - إدارة إشعارات وقوالب المدرسة

## Database Tables

- `UserNotifications` - الإشعارات المرسلة للمستخدمين
- `NotificationTemplates` - قوالب الإشعارات القابلة للإعادة

## Template System

### إنشاء قالب ذكي:

```json
{
  "type": "Academic",
  "titleEn": "New Grade Available",
  "titleAr": "درجة جديدة متاحة",
  "bodyEn": "Your grade for {{subjectName}} has been posted: {{grade}}",
  "bodyAr": "تم نشر درجتك في مادة {{subjectName}}: {{grade}}",
  "variables": ["subjectName", "grade"]
}
```

### استخدام القالب:

```json
{
  "userId": "123e4567-e89b-12d3-a456-426614174000",
  "variables": {
    "subjectName": "Mathematics",
    "grade": "95"
  }
}
```

## Integration

يُستخدم هذا الموديول من قبل جميع موديولز النظام لإرسال الإشعارات المهمة للمستخدمين:

### أمثلة على التكامل:

- **Grades Module**: إشعار عند نشر درجة جديدة
- **Attendance Module**: إشعار عند تسجيل غياب
- **Homework Module**: تذكير بموعد التسليم
- **Messaging Module**: إشعار برسالة جديدة
- **Announcements Module**: إشعار بالإعلانات الجديدة

## Implementation Example

```typescript
// في أي موديول آخر
constructor(
  private notificationsService: NotificationsService,
) {}

// إرسال إشعار بسيط
await this.notificationsService.notifyUser(
  userId,
  NotificationType.Academic,
  'New Grade Posted',
  'Your math grade has been posted',
  {
    actionUrl: '/grades/123',
    data: { gradeId: '123' }
  }
);

// إرسال إشعار من قالب
await this.notificationsService.sendFromTemplate(
  templateId,
  userId,
  { subjectName: 'Math', grade: '95' }
);
```
