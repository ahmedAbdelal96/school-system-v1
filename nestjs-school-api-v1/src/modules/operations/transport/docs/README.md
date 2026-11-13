# Transport Module

## Overview

نظام شامل لإدارة النقل المدرسي، بدءاً من إدارة الأسطول والسائقين وحتى تتبع الطلاب في الرحلات اليومية.

## Features

- إدارة شاملة لأسطول الحافلات
- نظام سائقين متكامل مع نظام المستخدمين
- خطوط سير مرنة وقابلة للتخصيص
- تخصيص ذكي للطلاب في الخطوط
- واجهات برمجة تطبيق شاملة
- تكامل مع نظام الإشعارات

## Database Tables

- `Buses` - إدارة الحافلات وربطها بالسائقين
- `BusRoutes` - خطوط السير والمحطات
- `StudentBusRoutes` - تخصيص الطلاب للخطوط

## API Endpoints

### Bus Management

- `POST /transport/buses` - إنشاء حافلة جديدة
- `GET /transport/buses` - قائمة الحافلات
- `GET /transport/buses/:id` - تفاصيل حافلة
- `PUT /transport/buses/:id` - تحديث حافلة
- `DELETE /transport/buses/:id` - حذف حافلة
- `PUT /transport/buses/:id/driver` - تخصيص سائق

### Route Management

- `POST /transport/routes` - إنشاء خط سير
- `GET /transport/routes` - قائمة الخطوط
- `GET /transport/routes/:id` - تفاصيل خط
- `PUT /transport/routes/:id` - تحديث خط
- `DELETE /transport/routes/:id` - حذف خط
- `PUT /transport/routes/:id/bus` - تخصيص حافلة

### Student Assignment

- `POST /transport/students/assign` - تخصيص طالب لخط
- `POST /transport/students/bulk-assign` - تخصيص جماعي
- `DELETE /transport/students/:studentId/routes/:routeId` - إزالة تخصيص
- `GET /transport/routes/:id/students` - طلاب في خط معين
- `GET /transport/students/:id/routes` - خطوط طالب معين

## Permissions

- `transport:buses:manage` - إدارة الحافلات
- `transport:routes:manage` - إدارة الخطوط
- `transport:students:assign` - تخصيص الطلاب

## Implementation Details

### Driver Integration

السائقين هم جزء من جدول `Users` مع role = `BusDriver`:

```typescript
// إنشاء سائق جديد
const driver = await prisma.users.create({
  data: {
    ...driverData,
    roleId: 'BusDriver',
  },
});

// تخصيص سائق لحافلة
await prisma.buses.update({
  where: { id: busId },
  data: { busDriverId: driver.id },
});
```

### Route Assignment Logic

```typescript
// تخصيص طالب لخط سير
const assignment = await prisma.studentBusRoutes.create({
  data: {
    studentId,
    busRouteId: routeId,
    schoolId,
  },
});
```

## Usage Examples

### إنشاء نظام نقل كامل:

```typescript
// 1. إضافة سائق
const driver = await usersService.createUser({
  ...driverData,
  roleId: 'BusDriver',
});

// 2. إضافة حافلة
const bus = await transportService.createBus({
  busNumber: 'B-001',
  capacity: 45,
  busDriverId: driver.id,
});

// 3. إنشاء خط سير
const route = await transportService.createRoute({
  name: 'الخط الأحمر',
  description: 'من المدرسة إلى حي الزهور',
  busId: bus.id,
});

// 4. تخصيص طلاب
await transportService.assignStudentToRoute({
  studentId: 'student-uuid',
  routeId: route.id,
});
```

## Future Enhancements

- تتبع GPS للحافلات في الوقت الفعلي
- تطبيقات موبايل للسائقين والوالدين
- نظام إشعارات ذكي للتأخيرات
- تقارير وإحصائيات متقدمة
- تكامل مع أنظمة السلامة
