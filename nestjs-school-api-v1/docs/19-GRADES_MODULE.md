# Grades Management Module - Complete Documentation

## 📋 Overview

The **Grades Module** is a comprehensive grade management system that handles grade recording, GPA calculation, aggregation, and transcript generation for students across all subjects and academic years.

### 🎯 Key Features

- ✅ **Grade Recording** - Record grades for individual students with automatic GPA calculation
- ✅ **Bulk Grade Creation** - Record grades for multiple students at once
- ✅ **Automatic GPA Calculation** - Integration with Grading Scales for automatic grade labels and GPA values
- ✅ **Student Aggregation** - Overall and subject-wise grade statistics for individual students
- ✅ **Class Aggregation** - Class-wide statistics including averages and performance distribution
- ✅ **Transcript Generation** - Comprehensive academic transcripts for students
- ✅ **Grade Statistics** - System-wide statistics with grade distribution
- ✅ **Multi-tenancy** - School-based access control with school isolation
- ✅ **Audit Logging** - Complete tracking of all grade operations
- ✅ **Pagination & Filtering** - Efficient querying with advanced filters
- ✅ **Bilingual Support** - Full Arabic and English support

---

## 🏗️ Architecture

### Database Schema

```prisma
model Grades {
  id               String         @id @default(uuid()) @db.Uuid
  studentId        String         @db.Uuid
  subjectId        String         @db.Uuid
  classId          String         @db.Uuid
  examId           String?        @db.Uuid
  academicYearId   String         @db.Uuid
  teacherId        String         @db.Uuid
  gradingScaleId   String?        @db.Uuid
  gradeType        String         @db.VarChar(50)
  gradeTypeAr      String?        @db.VarChar(50)
  score            Decimal        @db.Decimal(5, 2)
  maxScore         Decimal        @default(100) @db.Decimal(5, 2)
  gradeLabel       String?        @db.VarChar(10)
  gradeLabelAr     String?        @db.VarChar(10)
  gpaValue         Decimal?       @db.Decimal(3, 2)
  remarks          String?        @db.Text
  remarksAr        String?        @db.Text
  createdAt        DateTime       @default(now())
  updatedAt        DateTime       @updatedAt

  student          Students       @relation(fields: [studentId], references: [id], onDelete: Cascade)
  subject          Subjects       @relation(fields: [subjectId], references: [id], onDelete: Cascade)
  class            Classes        @relation(fields: [classId], references: [id], onDelete: Cascade)
  exam             Exams?         @relation(fields: [examId], references: [id], onDelete: SetNull)
  academicYear     AcademicYears  @relation(fields: [academicYearId], references: [id], onDelete: Cascade)
  teacher          Teachers       @relation(fields: [teacherId], references: [id], onDelete: Cascade)
  gradingScale     GradingScales? @relation(fields: [gradingScaleId], references: [id], onDelete: SetNull)

  @@index([studentId])
  @@index([subjectId])
  @@index([classId])
  @@index([examId])
  @@index([academicYearId])
  @@index([teacherId])
  @@map("grades")
}
```

### Module Structure

```
src/modules/academics/grades/
├── dto/
│   ├── create-grade.dto.ts          # Grade creation DTO
│   ├── update-grade.dto.ts          # Grade update DTO
│   ├── query-grades.dto.ts          # Pagination & filtering DTO
│   ├── grade-aggregation.dto.ts     # Aggregation filters & bulk DTO
│   └── index.ts
├── entities/
│   ├── grade.entity.ts              # Grade entity with relations
│   ├── grade-aggregation.entity.ts  # Aggregation result entities
│   ├── transcript.entity.ts         # Transcript entity
│   └── index.ts
├── grades.controller.ts             # REST API endpoints
├── grades.service.ts                # Business logic
└── grades.module.ts                 # Module definition
```

---

## 🔐 Permissions

The Grades module uses the following permissions:

| Permission      | Description             | Who Can Use                 |
| --------------- | ----------------------- | --------------------------- |
| `grades:create` | Create new grades       | Teachers, School Admins     |
| `grades:read`   | View grades and reports | Teachers, Students, Parents |
| `grades:update` | Update existing grades  | Teachers, School Admins     |
| `grades:delete` | Delete grades           | School Admins               |

### Access Control

- **Teachers**: Can create and update grades for their subjects
- **Students**: Can view their own grades only
- **Parents**: Can view their children's grades
- **School Admins**: Full access to all grades in their school
- **Super Admins**: Full access to all grades system-wide

---

## 🚀 API Endpoints

### 1. Create a Grade

**POST** `/grades`

**Permission**: `grades:create`

**Request Body**:

```json
{
  "studentId": "uuid",
  "subjectId": "uuid",
  "classId": "uuid",
  "examId": "uuid", // Optional
  "academicYearId": "uuid",
  "teacherId": "uuid",
  "gradingScaleId": "uuid", // Optional (enables auto GPA calculation)
  "gradeType": "Midterm Exam",
  "gradeTypeAr": "امتحان نصف الفصل",
  "score": 85.5,
  "maxScore": 100,
  "gradeLabel": "B+", // Optional (auto-calculated if gradingScaleId provided)
  "gradeLabelAr": "ب+",
  "gpaValue": 3.5, // Optional (auto-calculated if gradingScaleId provided)
  "remarks": "Good performance",
  "remarksAr": "أداء جيد"
}
```

**Response**: `201 Created`

```json
{
  "id": "uuid",
  "studentId": "uuid",
  "subjectId": "uuid",
  "classId": "uuid",
  "examId": "uuid",
  "academicYearId": "uuid",
  "teacherId": "uuid",
  "gradingScaleId": "uuid",
  "gradeType": "Midterm Exam",
  "gradeTypeAr": "امتحان نصف الفصل",
  "score": 85.5,
  "maxScore": 100,
  "gradeLabel": "B+",
  "gradeLabelAr": "ب+",
  "gpaValue": 3.5,
  "remarks": "Good performance",
  "remarksAr": "أداء جيد",
  "createdAt": "2025-11-10T...",
  "updatedAt": "2025-11-10T...",
  "student": { "id": "uuid", "userId": "uuid", "user": {...} },
  "subject": { "id": "uuid", "name": "Mathematics", "nameAr": "الرياضيات" },
  "class": { "id": "uuid", "name": "Class 10-A" },
  "exam": { "id": "uuid", "title": "Midterm Math Exam" },
  "teacher": { "id": "uuid", "userId": "uuid", "user": {...} }
}
```

---

### 2. Create Multiple Grades (Bulk)

**POST** `/grades/bulk`

**Permission**: `grades:create`

**Request Body**:

```json
{
  "grades": [
    {
      "studentId": "uuid",
      "subjectId": "uuid",
      "classId": "uuid",
      "academicYearId": "uuid",
      "teacherId": "uuid",
      "gradeType": "Quiz",
      "score": 90
    },
    {
      "studentId": "uuid2",
      "subjectId": "uuid",
      "classId": "uuid",
      "academicYearId": "uuid",
      "teacherId": "uuid",
      "gradeType": "Quiz",
      "score": 85
    }
  ]
}
```

**Response**: `201 Created`

```json
{
  "created": 25,
  "errors": ["Student: uuid3, Subject: uuid - Student not found"]
}
```

---

### 3. Get All Grades

**GET** `/grades`

**Permission**: `grades:read`

**Query Parameters**:

- `page` (number, default: 1)
- `limit` (number, default: 10, max: 100)
- `search` (string) - Search in student names, subjects, grade types
- `schoolId` (uuid) - Filter by school
- `studentId` (uuid) - Filter by student
- `subjectId` (uuid) - Filter by subject
- `classId` (uuid) - Filter by class
- `examId` (uuid) - Filter by exam
- `academicYearId` (uuid) - Filter by academic year
- `teacherId` (uuid) - Filter by teacher
- `gradeType` (string) - Filter by grade type
- `sortBy` (enum: `createdAt`, `score`, `gradeType`, `studentName`, default: `createdAt`)
- `sortOrder` (enum: `asc`, `desc`, default: `desc`)

**Response**: `200 OK`

```json
{
  "data": [
    {
      "id": "uuid",
      "studentId": "uuid",
      "score": 85.5,
      "gradeLabel": "B+",
      "student": { "user": { "firstName": "Ahmed", "lastName": "Ali" } },
      "subject": { "name": "Mathematics" },
      ...
    }
  ],
  "total": 100,
  "page": 1,
  "limit": 10
}
```

---

### 4. Get Student Grade Aggregation

**GET** `/grades/student/aggregation`

**Permission**: `grades:read`

**Query Parameters**:

- `studentId` (uuid, **required**)
- `academicYearId` (uuid, optional)
- `classId` (uuid, optional)
- `gradeType` (string, optional)

**Response**: `200 OK`

```json
{
  "studentId": "uuid",
  "studentName": "Ahmed Ali",
  "studentNameAr": "أحمد علي",
  "totalGrades": 45,
  "overallAverage": 87.5,
  "overallGPA": 3.7,
  "academicYearId": "uuid",
  "classId": "uuid",
  "subjectGrades": [
    {
      "subjectId": "uuid",
      "subjectName": "Mathematics",
      "subjectNameAr": "الرياضيات",
      "totalGrades": 10,
      "averageScore": 88.5,
      "minScore": 75,
      "maxScore": 98,
      "averageGPA": 3.8,
      "latestGrade": "A"
    },
    {
      "subjectId": "uuid2",
      "subjectName": "Science",
      "subjectNameAr": "العلوم",
      "totalGrades": 8,
      "averageScore": 85.0,
      "minScore": 70,
      "maxScore": 95,
      "averageGPA": 3.5,
      "latestGrade": "B+"
    }
  ]
}
```

---

### 5. Get Class Grade Aggregation

**GET** `/grades/class/aggregation`

**Permission**: `grades:read`

**Query Parameters**:

- `classId` (uuid, **required**)
- `academicYearId` (uuid, optional)
- `subjectId` (uuid, optional)
- `gradeType` (string, optional)

**Response**: `200 OK`

```json
{
  "classId": "uuid",
  "className": "Class 10-A",
  "classNameAr": "الصف العاشر - أ",
  "totalStudents": 30,
  "classAverage": 82.5,
  "classAverageGPA": 3.4,
  "highestScore": 98,
  "lowestScore": 55,
  "highPerformers": 12, // Students with GPA >= 3.5
  "lowPerformers": 3 // Students with GPA < 2.0
}
```

---

### 6. Get Overall Statistics

**GET** `/grades/statistics`

**Permission**: `grades:read`

**Query Parameters**:

- `schoolId` (uuid, optional)
- `academicYearId` (uuid, optional)
- `classId` (uuid, optional)
- `subjectId` (uuid, optional)
- `gradeType` (string, optional)

**Response**: `200 OK`

```json
{
  "totalGrades": 1250,
  "averageScore": 84.3,
  "averageGPA": 3.5,
  "highestScore": 100,
  "lowestScore": 35,
  "passingRate": 92.5,
  "gradeDistribution": {
    "A+": 150,
    "A": 200,
    "B+": 250,
    "B": 300,
    "C+": 200,
    "C": 100,
    "D": 40,
    "F": 10
  }
}
```

---

### 7. Generate Student Transcript

**GET** `/grades/transcript/:studentId/:academicYearId`

**Permission**: `grades:read`

**Path Parameters**:

- `studentId` (uuid)
- `academicYearId` (uuid)

**Response**: `200 OK`

```json
{
  "studentId": "uuid",
  "studentName": "Ahmed Ali",
  "studentNameAr": "أحمد علي",
  "schoolName": "Al-Amal International School",
  "schoolNameAr": "مدرسة الأمل الدولية",
  "academicYear": "2024/2025",
  "className": "Class 10-A",
  "classNameAr": "الصف العاشر - أ",
  "gradeLevelName": "Grade 10",
  "gradeLevelNameAr": "الصف العاشر",
  "overallGPA": 3.7,
  "overallPercentage": 87.5,
  "totalScore": 875,
  "maxPossibleScore": 1000,
  "generatedAt": "2025-11-10T...",
  "remarks": "Excellent Performance",
  "remarksAr": "أداء ممتاز",
  "subjects": [
    {
      "subjectName": "Mathematics",
      "subjectNameAr": "الرياضيات",
      "subjectCode": "MATH101",
      "totalScore": 175,
      "maxPossibleScore": 200,
      "percentage": 87.5,
      "gradeLabel": "B+",
      "gradeLabelAr": "ب+",
      "gpaValue": 3.5,
      "gradesBreakdown": [
        {
          "gradeType": "Midterm",
          "gradeTypeAr": "نصف الفصل",
          "score": 85,
          "maxScore": 100,
          "gradeLabel": "B+",
          "recordedDate": "2024-12-15T..."
        },
        {
          "gradeType": "Final",
          "gradeTypeAr": "نهائي",
          "score": 90,
          "maxScore": 100,
          "gradeLabel": "A",
          "recordedDate": "2025-05-20T..."
        }
      ]
    }
  ]
}
```

---

### 8. Get Single Grade

**GET** `/grades/:id`

**Permission**: `grades:read`

**Response**: `200 OK` (Same structure as create response)

---

### 9. Update Grade

**PATCH** `/grades/:id`

**Permission**: `grades:update`

**Request Body**: (All fields optional)

```json
{
  "score": 90,
  "gradeLabel": "A",
  "remarks": "Improved performance"
}
```

**Response**: `200 OK` (Updated grade entity)

---

### 10. Delete Grade

**DELETE** `/grades/:id`

**Permission**: `grades:delete`

**Response**: `204 No Content`

---

## 💡 Usage Examples

### Example 1: Record a Grade with Auto GPA Calculation

```typescript
// POST /grades
const gradeData = {
  studentId: '550e8400-e29b-41d4-a716-446655440000',
  subjectId: '660e8400-e29b-41d4-a716-446655440000',
  classId: '770e8400-e29b-41d4-a716-446655440000',
  academicYearId: '880e8400-e29b-41d4-a716-446655440000',
  teacherId: '990e8400-e29b-41d4-a716-446655440000',
  gradingScaleId: 'aa0e8400-e29b-41d4-a716-446655440000', // Enable auto calculation
  gradeType: 'Midterm Exam',
  gradeTypeAr: 'امتحان نصف الفصل',
  score: 85.5,
  maxScore: 100,
};

// Grade label and GPA will be automatically calculated based on the grading scale
```

---

### Example 2: Bulk Grade Recording for a Class

```typescript
// POST /grades/bulk
const bulkGrades = {
  grades: [
    {
      studentId: 'student-uuid-1',
      subjectId: 'math-uuid',
      classId: 'class-uuid',
      academicYearId: 'year-uuid',
      teacherId: 'teacher-uuid',
      gradingScaleId: 'scale-uuid',
      gradeType: 'Quiz 1',
      score: 90,
      maxScore: 100,
    },
    {
      studentId: 'student-uuid-2',
      subjectId: 'math-uuid',
      classId: 'class-uuid',
      academicYearId: 'year-uuid',
      teacherId: 'teacher-uuid',
      gradingScaleId: 'scale-uuid',
      gradeType: 'Quiz 1',
      score: 85,
      maxScore: 100,
    },
    // ... 28 more students
  ],
};
```

---

### Example 3: Get Student Performance Report

```typescript
// GET /grades/student/aggregation?studentId=uuid&academicYearId=uuid

// Returns:
// - Overall average and GPA
// - Subject-wise breakdown
// - Min/max scores per subject
// - Latest grade for each subject
```

---

### Example 4: Generate Transcript

```typescript
// GET /grades/transcript/student-uuid/academic-year-uuid

// Returns comprehensive transcript including:
// - Student and school details
// - All subjects with grade breakdowns
// - Overall GPA and percentage
// - Detailed remarks
```

---

## 🧪 Testing Guide

### 1. Unit Tests

```bash
npm run test -- grades.service.spec.ts
```

Test scenarios:

- ✅ Create grade with valid data
- ✅ Create grade with auto GPA calculation
- ✅ Validate dependencies (student, subject, class, etc.)
- ✅ Calculate aggregations correctly
- ✅ Generate transcript with correct calculations
- ✅ Handle missing data gracefully

### 2. E2E Tests

```bash
npm run test:e2e -- grades.e2e-spec.ts
```

Test flows:

1. Create a grade → Verify GPA auto-calculation
2. Bulk create grades → Verify error handling
3. Query grades with filters → Verify results
4. Get student aggregation → Verify calculations
5. Get class aggregation → Verify statistics
6. Generate transcript → Verify completeness

---

## 🔒 Security Considerations

### 1. School Isolation

```typescript
// All queries automatically filter by school
where: {
  student: {
    schoolId: currentUserSchoolId;
  }
}
```

### 2. Role-Based Access

- Teachers can only view/edit grades for their subjects
- Students can only view their own grades
- Parents can only view their children's grades
- School admins have full access within their school

### 3. Audit Logging

All grade operations are logged with:

- User ID
- Timestamp
- Action (create/update/delete)
- Grade details

---

## 📊 Business Logic

### 1. Automatic GPA Calculation

When a `gradingScaleId` is provided:

1. System fetches the grading scale and its items
2. Finds the matching grade item based on score
3. Extracts grade label (e.g., "A") and GPA value (e.g., 4.0)
4. Stores these values with the grade

### 2. Aggregation Calculations

**Student Aggregation**:

- Groups grades by subject
- Calculates average, min, max per subject
- Computes overall average and GPA

**Class Aggregation**:

- Calculates class-wide statistics
- Identifies high performers (GPA >= 3.5)
- Identifies low performers (GPA < 2.0)

### 3. Transcript Generation

1. Fetches all grades for student in academic year
2. Groups by subject
3. Calculates totals and percentages
4. Includes detailed breakdown per subject
5. Computes overall GPA and percentage

---

## 🚀 Performance Optimizations

### 1. Database Indexes

```prisma
@@index([studentId])
@@index([subjectId])
@@index([classId])
@@index([academicYearId])
@@index([teacherId])
```

### 2. Query Optimization

- Uses `select` to fetch only required fields
- Includes relations only when needed
- Implements pagination for large datasets

### 3. Caching Strategy (Future)

- Cache frequently accessed student aggregations
- Cache class statistics
- Invalidate cache on grade updates

---

## 📈 Future Enhancements

### Phase 1 (Planned)

- [ ] Grade comparison charts
- [ ] Performance trends over time
- [ ] Predictive analytics for student performance
- [ ] Grade curve adjustments
- [ ] Weighted grade calculations

### Phase 2 (Planned)

- [ ] Export transcripts to PDF
- [ ] Email transcripts to parents
- [ ] Grade improvement suggestions
- [ ] Peer comparison (anonymized)
- [ ] Grade distribution visualization

---

## 🐛 Troubleshooting

### Issue 1: GPA Not Calculating

**Cause**: Missing or invalid `gradingScaleId`

**Solution**: Ensure the grading scale exists and has valid items

### Issue 2: Transcript Generation Fails

**Cause**: No grades found for the student

**Solution**: Verify grades exist for the academic year

### Issue 3: Bulk Creation Partial Failures

**Cause**: Some students/subjects don't exist

**Solution**: Check the `errors` array in response for details

---

## 📝 Change Log

### v1.0.0 - Initial Release (Nov 10, 2025)

- ✅ Complete CRUD operations
- ✅ Automatic GPA calculation
- ✅ Student and class aggregations
- ✅ Transcript generation
- ✅ Bulk grade creation
- ✅ Comprehensive filtering and pagination
- ✅ Full bilingual support
- ✅ School-based multi-tenancy
- ✅ Role-based access control

---

## 📚 Related Documentation

- [Exams Module](./18-EXAMS_MODULE.md)
- [Grading Scales Module](./17-GRADING_SCALES_MODULE.md)
- [Students Module](./12-STUDENTS_MODULE.md)
- [Subjects Module](./SUBJECTS_MODULE.md)
- [Authentication & Authorization](./05-AUTH_MODULE_GUIDE.md)

---

**Module Status**: ✅ **Production Ready**

**Last Updated**: November 10, 2025

**Maintainer**: School Management System Team
