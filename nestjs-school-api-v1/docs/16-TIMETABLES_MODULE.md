# 📅 Timetables Module - Complete Implementation Guide

## Overview

The **Timetables Module** provides a robust system for managing school timetables (class schedules) with automatic conflict detection for teachers, classes, and rooms. This module ensures that scheduling conflicts are prevented before they occur.

---

## 🎯 Features Implemented

### Core Features

- ✅ **CRUD Operations** - Create, Read, Update, Delete timetable entries
- ✅ **Automatic Conflict Detection** - Prevents overlapping schedules for:
  - Teachers (can't teach two classes at once)
  - Classes (can't have two subjects at the same time)
  - Rooms (can't be double-booked)
- ✅ **Multi-tenancy Support** - School-based isolation
- ✅ **Academic Year Integration** - Automatically associates with current year
- ✅ **Time Management** - Handles time ranges and overlap detection
- ✅ **Multiple View Types**:
  - Class weekly timetable
  - Teacher weekly timetable
  - Room/Location timetable
  - Full school timetable

### Advanced Features

- ✅ **Pagination & Filtering** - Efficient data retrieval
- ✅ **Swagger Documentation** - Complete API documentation
- ✅ **Role-based Access Control** - Granular permissions
- ✅ **Comprehensive Validation** - Input validation and business rules
- ✅ **Error Handling** - Detailed error messages
- ✅ **Audit Logging** - All operations logged

---

## 📁 Module Structure

```
src/modules/academics/timetables/
├── dto/
│   ├── create-timetable.dto.ts      # Create timetable DTO
│   ├── update-timetable.dto.ts      # Update timetable DTO
│   ├── query-timetables.dto.ts      # Query/filter DTO
│   ├── check-conflicts.dto.ts       # Conflict check DTO
│   └── index.ts                     # DTO exports
├── entities/
│   └── timetable.entity.ts          # Response entity
├── timetables.service.ts            # Business logic
├── timetables.controller.ts         # API endpoints
└── timetables.module.ts             # Module definition
```

---

## 🔗 Database Schema

The module uses the `Timetables` table from Prisma schema:

```prisma
model Timetables {
  id             String         @id @default(uuid())
  schoolId       String?
  academicYearId String?
  classId        String?
  subjectId      String?
  teacherId      String?
  dayOfWeek      String?        // Monday, Tuesday, etc.
  startTime      DateTime?      // Time component only
  endTime        DateTime?      // Time component only
  location       String?        // Room number or location
  createdAt      DateTime?      @default(now())
  updatedAt      DateTime?      @updatedAt

  // Relations
  schools        Schools?       @relation(fields: [schoolId])
  classes        Classes?       @relation(fields: [classId])
  subjects       Subjects?      @relation(fields: [subjectId])
  users          Users?         @relation(fields: [teacherId])
  academicYears  AcademicYears? @relation(fields: [academicYearId])
}
```

---

## 🚀 API Endpoints

### 1. Create Timetable Entry

**POST** `/api/v1/timetables`

**Request Body:**

```json
{
  "schoolId": "uuid",
  "academicYearId": "uuid", // Optional - uses current year if not provided
  "classId": "uuid",
  "subjectId": "uuid",
  "teacherId": "uuid", // Optional
  "dayOfWeek": "Monday",
  "startTime": "08:00", // HH:MM format
  "endTime": "09:00", // HH:MM format
  "location": "Room 101" // Optional
}
```

**Response:**

```json
{
  "id": "uuid",
  "schoolId": "uuid",
  "schoolName": "Al-Noor School",
  "classId": "uuid",
  "className": "Grade 10-A",
  "subjectId": "uuid",
  "subjectName": "Mathematics",
  "teacherId": "uuid",
  "teacherName": "Ahmed Hassan",
  "dayOfWeek": "Monday",
  "startTime": "2024-01-01T08:00:00.000Z",
  "endTime": "2024-01-01T09:00:00.000Z",
  "location": "Room 101",
  "academicYearName": "2024-2025"
}
```

**Access:** Superadmin, ITSupport, Admin

---

### 2. Check Timetable Conflicts

**POST** `/api/v1/timetables/check-conflicts`

**Request Body:**

```json
{
  "schoolId": "uuid",
  "classId": "uuid",
  "teacherId": "uuid",
  "location": "Room 101",
  "dayOfWeek": "Monday",
  "startTime": "08:00",
  "endTime": "09:00",
  "excludeId": "uuid" // Optional - for update scenarios
}
```

**Response:**

```json
{
  "hasConflict": true,
  "conflicts": [
    {
      "type": "teacher",
      "message": "Teacher is already teaching another class at this time",
      "conflictingTimetable": {
        "id": "uuid",
        "className": "Grade 9-B",
        "subjectName": "Physics"
      }
    }
  ]
}
```

---

### 3. Get All Timetables (Paginated)

**GET** `/api/v1/timetables?page=1&limit=10&schoolId=uuid&classId=uuid&teacherId=uuid&dayOfWeek=Monday`

**Query Parameters:**

- `page` - Page number (default: 1)
- `limit` - Items per page (default: 10, max: 100)
- `schoolId` - Filter by school
- `academicYearId` - Filter by academic year
- `classId` - Filter by class
- `subjectId` - Filter by subject
- `teacherId` - Filter by teacher
- `dayOfWeek` - Filter by day
- `location` - Filter by room
- `sortBy` - Sort field (default: dayOfWeek)
- `sortOrder` - Sort order: asc/desc (default: asc)

**Access:** Superadmin, ITSupport, Admin, Teacher

---

### 4. Get Class Weekly Timetable

**GET** `/api/v1/timetables/class/:classId/week`

Returns the full weekly schedule for a specific class, ordered by day and time.

**Access:** All authenticated users (Superadmin, Admin, Teacher, Student, Parent)

---

### 5. Get Teacher Weekly Timetable

**GET** `/api/v1/timetables/teacher/:teacherId/week`

Returns the full weekly schedule for a specific teacher.

**Access:** Superadmin, ITSupport, Admin, Teacher

---

### 6. Get Room Timetable

**GET** `/api/v1/timetables/room/:schoolId/:location`

Returns the schedule for a specific room/location.

**Access:** Superadmin, ITSupport, Admin

---

### 7. Get Full School Timetable

**GET** `/api/v1/timetables/school/:schoolId/full?academicYearId=uuid`

Returns the complete timetable for a school, optionally filtered by academic year.

**Access:** Superadmin, ITSupport, Admin

---

### 8. Get Timetable Entry by ID

**GET** `/api/v1/timetables/:id`

**Access:** Superadmin, ITSupport, Admin, Teacher

---

### 9. Update Timetable Entry

**PATCH** `/api/v1/timetables/:id`

**Request Body:** (all fields optional)

```json
{
  "dayOfWeek": "Tuesday",
  "startTime": "10:00",
  "endTime": "11:00",
  "location": "Room 102",
  "teacherId": "uuid"
}
```

**Access:** Superadmin, ITSupport, Admin

---

### 10. Delete Timetable Entry

**DELETE** `/api/v1/timetables/:id`

**Response:**

```json
{
  "message": "Timetable entry deleted successfully"
}
```

**Access:** Superadmin, ITSupport, Admin

---

## 🧪 Testing Guide

### Test Scenarios

#### 1. **Create Basic Timetable**

```bash
curl -X POST http://localhost:8000/api/v1/timetables \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "schoolId": "YOUR_SCHOOL_ID",
    "classId": "YOUR_CLASS_ID",
    "subjectId": "YOUR_SUBJECT_ID",
    "teacherId": "YOUR_TEACHER_ID",
    "dayOfWeek": "Monday",
    "startTime": "08:00",
    "endTime": "09:00",
    "location": "Room 101"
  }'
```

#### 2. **Test Conflict Detection - Teacher Conflict**

Try to create two sessions for the same teacher at overlapping times:

```bash
# Session 1: Monday 08:00-09:00
# Session 2: Monday 08:30-09:30 (SHOULD FAIL)
```

#### 3. **Test Conflict Detection - Class Conflict**

Try to schedule two subjects for the same class at the same time.

#### 4. **Test Conflict Detection - Room Conflict**

Try to book the same room twice at overlapping times.

#### 5. **Get Weekly Timetable**

```bash
curl -X GET http://localhost:8000/api/v1/timetables/class/CLASS_ID/week \
  -H "Authorization: Bearer YOUR_TOKEN"
```

#### 6. **Filter Timetables**

```bash
# By day
curl -X GET "http://localhost:8000/api/v1/timetables?dayOfWeek=Monday"

# By teacher
curl -X GET "http://localhost:8000/api/v1/timetables?teacherId=TEACHER_ID"

# By room
curl -X GET "http://localhost:8000/api/v1/timetables?location=Room 101"
```

---

## ⚙️ Business Logic

### Conflict Detection Algorithm

The module checks three types of conflicts:

1. **Class Conflicts**: A class cannot have two sessions at the same time
   - Checks: Same school, same class, same day, overlapping time

2. **Teacher Conflicts**: A teacher cannot teach two classes simultaneously
   - Checks: Same school, same teacher, same day, overlapping time

3. **Room Conflicts**: A room cannot be used by two classes at once
   - Checks: Same school, same room, same day, overlapping time

### Time Overlap Detection

Two time ranges overlap if:

```
start1 < end2 AND end1 > start2
```

Example:

- Session A: 08:00-09:00
- Session B: 08:30-09:30
- Result: CONFLICT (overlaps from 08:30-09:00)

### Academic Year Auto-Assignment

If no `academicYearId` is provided during creation, the system automatically:

1. Finds the current active academic year for the school
2. Assigns it to the timetable entry

---

## 🔒 Security & Authorization

### Role-Based Access

| Operation    | Superadmin | ITSupport | Admin | Teacher | Student | Parent |
| ------------ | ---------- | --------- | ----- | ------- | ------- | ------ |
| Create       | ✅         | ✅        | ✅    | ❌      | ❌      | ❌     |
| Update       | ✅         | ✅        | ✅    | ❌      | ❌      | ❌     |
| Delete       | ✅         | ✅        | ✅    | ❌      | ❌      | ❌     |
| View All     | ✅         | ✅        | ✅    | ✅      | ❌      | ❌     |
| View Class   | ✅         | ✅        | ✅    | ✅      | ✅      | ✅     |
| View Teacher | ✅         | ✅        | ✅    | ✅      | ❌      | ❌     |

---

## 📊 Use Cases

### 1. **Create Full School Timetable**

- Admin creates sessions for all classes for the week
- System prevents conflicts automatically
- Teachers and students can view their schedules

### 2. **Substitute Teacher Assignment**

- Admin updates a session to assign a different teacher
- System checks if substitute is available
- Students see updated schedule immediately

### 3. **Room Management**

- Admin wants to see which rooms are occupied at what times
- Views room timetable to find available slots
- Books room for special events

### 4. **Teacher Workload Monitoring**

- Admin views teacher's weekly timetable
- Ensures fair distribution of teaching hours
- Identifies free periods for meetings

---

## 🐛 Common Issues & Solutions

### Issue 1: "Timetable conflicts detected"

**Solution:** Check if:

- Teacher is already scheduled at that time
- Class already has a session
- Room is already booked

### Issue 2: "Start time must be before end time"

**Solution:** Ensure `endTime` is later than `startTime`

### Issue 3: "Academic Year not found"

**Solution:**

- Create an academic year first
- Set `isActive: true` for the current year
- Or provide `academicYearId` explicitly

---

## 📈 Next Steps

### Planned Enhancements

1. **Recurring Sessions** - Create weekly recurring sessions in one go
2. **Bulk Import** - Import timetables from Excel/CSV
3. **Timetable Templates** - Save and reuse timetable patterns
4. **Notifications** - Alert teachers/students about schedule changes
5. **Statistics** - Teacher workload reports, room utilization metrics
6. **Mobile App Integration** - Real-time timetable sync

---

## 🧩 Integration Points

### Modules This Depends On:

- **Schools** - Multi-tenancy
- **Academic Years** - Year context
- **Classes** - Class scheduling
- **Subjects** - What to teach
- **Users** (Teachers) - Who teaches
- **Auth** - Authorization

### Modules That Will Use This:

- **Attendance** - Track which sessions students attended
- **Homework** - Assign homework for specific sessions
- **Exams** - Schedule exams based on timetable
- **Notifications** - Send session reminders

---

## ✅ Completion Checklist

- [x] Create DTOs (Create, Update, Query, Conflict Check)
- [x] Create Entity class
- [x] Implement Service with business logic
- [x] Implement conflict detection
- [x] Create Controller with all endpoints
- [x] Add Swagger documentation
- [x] Register module in app.module
- [x] Add role-based access control
- [x] Create comprehensive documentation
- [ ] Manual testing of all endpoints
- [ ] Integration testing
- [ ] Performance testing (large datasets)

---

## 📝 Notes for Developers

1. **Time Handling**: Times are stored as `DateTime` in database but only the time component matters. Use `HH:MM` format in API.

2. **Conflict Detection**: Always runs before create/update. Cannot be bypassed.

3. **Academic Year**: If not provided, uses current active year. Ensure at least one year exists.

4. **Day of Week**: Use full names (Monday, Tuesday, etc.), case-insensitive.

5. **Soft Delete**: This module uses hard delete. Consider adding soft delete for audit purposes.

---

**Implementation Date:** November 10, 2025  
**Status:** ✅ Complete  
**Next Module:** Grading Scales

---

For questions or issues, refer to the main project documentation or contact the development team.
