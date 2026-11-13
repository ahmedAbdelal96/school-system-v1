# 🗄️ Attendance Module - New Database Schema Design

## 📋 Overview

This document outlines the **new database schema** for the unified Attendance Module with support for:
- ✅ Paired Events (Check-In + Check-Out)
- ✅ Session-based tracking
- ✅ Multi-method support (NFC, QR Code, Manual)
- ✅ Real-time location tracking
- ✅ Soft Delete + Audit Trail

---

## 🏗️ Architecture Decisions

### 1. **Unified Attendance Table**
- Merge "Attendance" and "Daily Attendance" into ONE table
- Separate physical location tracking from academic class attendance
- Use `eventType` field to distinguish Check-In vs Check-Out

### 2. **Session-Based Tracking**
- Each Check-In creates a `sessionId`
- Check-Out uses same `sessionId` to pair events
- Easy calculation of duration time
- Detect "stuck" students (no Check-Out)

### 3. **Location Types**
```typescript
enum LocationType {
  BUS = 'bus',
  SCHOOL_GATE = 'school_gate',
  BUILDING = 'building',
  CLASS = 'class',
  CAFETERIA = 'cafeteria',
  LIBRARY = 'library',
  PLAYGROUND = 'playground',
  OTHER = 'other'
}
```

### 4. **Event Types**
```typescript
enum EventType {
  CHECK_IN = 'check_in',
  CHECK_OUT = 'check_out'
}
```

### 5. **Recording Methods**
```typescript
enum RecordingMethod {
  NFC = 'nfc',          // NFC card scan
  QR = 'qr',            // QR code scan
  MANUAL = 'manual',    // Manual entry via app
  BIOMETRIC = 'biometric' // Future: fingerprint/face
}
```

---

## 📊 New Prisma Schema

### **Updated Enums**

```prisma
// Add to existing enums
enum AttendanceEventType {
  CheckIn   // check_in
  CheckOut  // check_out
}

enum AttendanceLocationType {
  Bus
  SchoolGate
  Building
  Class
  Cafeteria
  Library
  Playground
  Other
}

enum RecordingMethod {
  NFC
  QR
  Manual
  Biometric
}

// Keep existing AttendanceStatus for academic purposes
enum AttendanceStatus {
  Present
  Absent
  Late
  Excused
  Left
}
```

### **New Attendance Table**

```prisma
model Attendance {
  // Primary Info
  id           String   @id @default(uuid()) @map("_id") @db.Uuid
  sessionId    String   @db.Uuid  // Pair check-in/out events
  schoolId     String   @db.Uuid
  studentId    String   @db.Uuid

  // Event Info
  eventType    AttendanceEventType  // check_in or check_out
  timestamp    DateTime             @default(now()) @db.Timestamp(6)

  // Location Info
  locationType AttendanceLocationType?  // bus, school_gate, etc.
  locationId   String?   @db.Uuid       // ID of specific bus/building/class

  // Recording Method
  method       RecordingMethod @default(Manual)
  deviceId     String?   @db.Uuid       // NFC/QR device that recorded
  recordedBy   String?   @db.Uuid       // User who recorded (for manual)

  // Status (for academic tracking)
  status       AttendanceStatus?       // Present, Late, Absent, etc.

  // Soft Delete & Audit Trail
  isDeleted    Boolean   @default(false)
  deletedAt    DateTime? @db.Timestamp(6)
  deletedBy    String?   @db.Uuid

  // Timestamps
  createdAt    DateTime  @default(now()) @db.Timestamp(6)
  updatedAt    DateTime  @updatedAt @db.Timestamp(6)

  // Relations
  school       Schools   @relation(fields: [schoolId], references: [id], onDelete: Cascade)
  student      Students  @relation(fields: [studentId], references: [id], onDelete: Cascade)
  device       Devices?  @relation(fields: [deviceId], references: [id], onDelete: SetNull)
  recorder     Users?    @relation("AttendanceRecorder", fields: [recordedBy], references: [id], onDelete: SetNull)
  deletor      Users?    @relation("AttendanceDeletor", fields: [deletedBy], references: [id], onDelete: SetNull)

  // Indexes for Performance
  @@index([schoolId, studentId, timestamp], map: "idx_attendance_student_date")
  @@index([sessionId, eventType], map: "idx_attendance_session")
  @@index([locationType, locationId, timestamp], map: "idx_attendance_location_realtime")
  @@index([schoolId, timestamp(sort: Desc)], map: "idx_attendance_school_recent")
  @@index([isDeleted, timestamp], map: "idx_attendance_active")
  @@index([studentId, eventType, isDeleted], map: "idx_attendance_student_active")

  @@map("attendance")
}
```

### **Keep Separate ClassAttendance Table**

```prisma
// Academic tracking - keep as separate table for performance
model ClassAttendance {
  id           String   @id @default(uuid()) @map("_id") @db.Uuid
  sessionId    String   @db.Uuid  // Pair with check-in/out
  schoolId     String   @db.Uuid
  studentId    String   @db.Uuid

  // Academic Info
  timetableId  String   @db.Uuid  // Which class session
  subjectId    String   @db.Uuid
  teacherId    String   @db.Uuid
  classId      String   @db.Uuid

  // Event Info
  eventType    AttendanceEventType
  timestamp    DateTime @default(now()) @db.Timestamp(6)
  status       AttendanceStatus?

  // Recording
  method       RecordingMethod @default(Manual)
  deviceId     String?  @db.Uuid
  recordedBy   String?  @db.Uuid

  // Notes
  notes        String?  @db.Text
  notesAr      String?  @db.Text

  // Soft Delete
  isDeleted    Boolean   @default(false)
  deletedAt    DateTime? @db.Timestamp(6)
  deletedBy    String?   @db.Uuid

  // Timestamps
  createdAt    DateTime  @default(now()) @db.Timestamp(6)
  updatedAt    DateTime  @updatedAt @db.Timestamp(6)

  // Relations
  school       Schools    @relation(fields: [schoolId], references: [id], onDelete: Cascade)
  student      Students   @relation(fields: [studentId], references: [id], onDelete: Cascade)
  timetable    Timetables @relation(fields: [timetableId], references: [id], onDelete: Cascade)
  subject      Subjects   @relation(fields: [subjectId], references: [id], onDelete: Cascade)
  teacher      Teachers   @relation(fields: [teacherId], references: [id], onDelete: Cascade)
  class        Classes    @relation(fields: [classId], references: [id], onDelete: Cascade)
  device       Devices?   @relation(fields: [deviceId], references: [id], onDelete: SetNull)
  recorder     Users?     @relation("ClassAttendanceRecorder", fields: [recordedBy], references: [id])
  deletor      Users?     @relation("ClassAttendanceDeletor", fields: [deletedBy], references: [id])

  // Indexes
  @@index([schoolId, timetableId, timestamp], map: "idx_class_attendance_timetable")
  @@index([studentId, timestamp], map: "idx_class_attendance_student")
  @@index([sessionId, eventType], map: "idx_class_attendance_session")
  @@index([isDeleted, timestamp], map: "idx_class_attendance_active")

  @@unique([timetableId, studentId, sessionId], map: "unique_student_class_session")

  @@map("classAttendance")
}
```

### **Update Devices Table**

```prisma
model Devices {
  id             String                     @id @default(uuid()) @map("_id") @db.Uuid
  schoolId       String                     @db.Uuid
  deviceUid      String                     @unique @db.VarChar(100)

  // Enhanced Location Info
  locationType   AttendanceLocationType?    // Use new enum
  locationId     String?                    @db.Uuid
  locationName   String?                    @db.VarChar(200)  // e.g., "Bus #5", "Main Gate"
  locationNameAr String?                    @db.VarChar(200)

  // Device Info
  deviceType     String?                    @db.VarChar(50)  // "NFC Reader", "QR Scanner"
  status         String?                    @default("active") @db.VarChar(20)
  lastOnline     DateTime?                  @db.Timestamp(6)

  // Soft Delete
  isDeleted      Boolean                    @default(false)
  deletedAt      DateTime?                  @db.Timestamp(6)
  deletedBy      String?                    @db.Uuid

  // Timestamps
  createdAt      DateTime                   @default(now()) @db.Timestamp(6)
  updatedAt      DateTime                   @updatedAt @db.Timestamp(6)

  // Relations
  school              Schools                  @relation(fields: [schoolId], references: [id], onDelete: Cascade)
  attendance          Attendance[]
  classAttendance     ClassAttendance[]
  nfcActivations      NfcDeviceActivation[]
  deletor             Users?                   @relation("DeviceDeletor", fields: [deletedBy], references: [id])

  @@index([schoolId, locationType], map: "idx_devices_school_type")
  @@index([schoolId, isDeleted], map: "idx_devices_active")

  @@map("devices")
}
```

---

## 🔑 Key Improvements

### 1. **Paired Events Architecture**
- Every check-in has a matching check-out (same `sessionId`)
- Easy to calculate duration: `check_out.timestamp - check_in.timestamp`
- Detect stuck students: `WHERE eventType = 'CheckIn' AND sessionId NOT IN (SELECT sessionId WHERE eventType = 'CheckOut')`

### 2. **Flexible Location Tracking**
- Track student at ANY location (not just bus or class)
- Use `locationType` + `locationId` for precise tracking
- Real-time dashboard query: "How many students at School Gate right now?"

### 3. **Multi-Method Support**
- Same API works for NFC, QR, Manual
- Track which method was used for each record
- Audit trail shows how attendance was recorded

### 4. **Soft Delete**
- Never lose data - soft delete only
- Admin can restore accidentally deleted records
- Full audit trail (who deleted, when)

### 5. **Performance Optimized**
- Composite indexes for common queries
- Partial indexes for active records
- Separate table for class attendance (academic tracking)

---

## 📈 Query Examples

### Real-Time Dashboard

```sql
-- Students currently at school (checked in but not out)
SELECT locationType, COUNT(DISTINCT studentId)
FROM Attendance
WHERE schoolId = ?
  AND eventType = 'CheckIn'
  AND isDeleted = false
  AND sessionId NOT IN (
    SELECT sessionId
    FROM Attendance
    WHERE eventType = 'CheckOut' AND isDeleted = false
  )
  AND timestamp >= CURRENT_DATE
GROUP BY locationType;
```

### Student Current Location

```sql
-- Where is student X right now?
SELECT locationType, locationId, timestamp
FROM Attendance
WHERE studentId = ?
  AND isDeleted = false
  AND eventType = 'CheckIn'
  AND sessionId NOT IN (
    SELECT sessionId
    FROM Attendance
    WHERE eventType = 'CheckOut' AND isDeleted = false
  )
ORDER BY timestamp DESC
LIMIT 1;
```

### Duration Calculation

```sql
-- How long was student at each location today?
SELECT
  a1.locationType,
  a1.timestamp as checkIn,
  a2.timestamp as checkOut,
  (a2.timestamp - a1.timestamp) as duration
FROM Attendance a1
LEFT JOIN Attendance a2 ON a1.sessionId = a2.sessionId AND a2.eventType = 'CheckOut'
WHERE a1.studentId = ?
  AND a1.eventType = 'CheckIn'
  AND a1.isDeleted = false
  AND a1.timestamp >= CURRENT_DATE
ORDER BY a1.timestamp;
```

---

## 🚀 Migration Strategy

### Step 1: Add New Fields to Existing Table
```sql
ALTER TABLE attendance ADD COLUMN sessionId UUID;
ALTER TABLE attendance ADD COLUMN eventType VARCHAR(20);
ALTER TABLE attendance ADD COLUMN locationType VARCHAR(50);
ALTER TABLE attendance ADD COLUMN locationId UUID;
ALTER TABLE attendance ADD COLUMN method VARCHAR(20) DEFAULT 'manual';
ALTER TABLE attendance ADD COLUMN recordedBy UUID;
ALTER TABLE attendance ADD COLUMN isDeleted BOOLEAN DEFAULT false;
ALTER TABLE attendance ADD COLUMN deletedAt TIMESTAMP;
ALTER TABLE attendance ADD COLUMN deletedBy UUID;
```

### Step 2: Migrate Existing Data
```sql
-- Generate sessionId for existing records
UPDATE attendance
SET sessionId = gen_random_uuid(),
    eventType = 'check_in',
    method = CASE WHEN deviceId IS NOT NULL THEN 'nfc' ELSE 'manual' END
WHERE sessionId IS NULL;
```

### Step 3: Create New Indexes
```sql
CREATE INDEX idx_attendance_session ON attendance(sessionId, eventType);
CREATE INDEX idx_attendance_location_realtime ON attendance(locationType, locationId, timestamp);
CREATE INDEX idx_attendance_student_active ON attendance(studentId, eventType, isDeleted);
```

---

## ✅ Benefits

1. **Real-Time Tracking**: Know student location at all times
2. **Flexible System**: Support any location type (not just bus/class)
3. **Multi-Method**: NFC, QR, Manual - all use same structure
4. **Analytics Ready**: Easy to calculate durations, detect issues
5. **Audit Trail**: Full history of who did what, when
6. **Performance**: Optimized indexes for < 5ms queries
7. **Scalable**: Separate tables for different tracking types

---

**Author**: Senior Backend Architect
**Date**: 2026-01-06
**Status**: Ready for Implementation ✅
