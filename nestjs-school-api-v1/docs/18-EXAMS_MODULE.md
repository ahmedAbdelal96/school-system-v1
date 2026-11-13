# Exams Module - Complete Guide

## Overview

The Exams module provides a comprehensive system for managing exams, recording results, and calculating grades across schools. It integrates seamlessly with the Grading Scales module for automatic grade calculation.

---

## Features

### 1. **Exam Management**

- Create, update, and delete exams
- Multi-language support (English and Arabic)
- Automatic teacher and academic year assignment
- Integration with grading scales

### 2. **Result Recording**

- Record single student results
- Bulk result recording (multiple students at once)
- Automatic grade calculation using grading scales
- GPA calculation

### 3. **Exam Scheduling & Querying**

- Get upcoming exams by class or student
- Filter exams by date range, subject, class, teacher
- Search functionality
- Pagination support

### 4. **Statistics & Analytics**

- Exam statistics (pass rate, average score, etc.)
- Highest/lowest scores
- Attended vs. total students

### 5. **Access Control**

- Role-based authorization
- School-based data isolation
- Teacher can only see their assigned exams

---

## Database Schema

### Exams Table

| Field            | Type         | Description                               |
| ---------------- | ------------ | ----------------------------------------- |
| `id`             | UUID         | Primary key                               |
| `schoolId`       | UUID         | Foreign key to Schools                    |
| `subjectId`      | UUID         | Foreign key to Subjects                   |
| `classId`        | UUID         | Foreign key to Classes                    |
| `teacherId`      | UUID         | Foreign key to Users (teacher)            |
| `academicYearId` | UUID         | Foreign key to AcademicYears              |
| `gradingScaleId` | UUID         | Foreign key to GradingScales (optional)   |
| `examType`       | String(50)   | Type of exam (Midterm, Final, Quiz, etc.) |
| `title`          | String(200)  | Exam title                                |
| `titleAr`        | String(200)  | Arabic title                              |
| `description`    | Text         | Exam description                          |
| `descriptionAr`  | Text         | Arabic description                        |
| `examDate`       | Timestamp    | Exam date and time                        |
| `duration`       | Integer      | Duration in minutes                       |
| `totalMarks`     | Decimal(5,2) | Total marks for the exam                  |
| `passingMarks`   | Decimal(5,2) | Minimum marks to pass                     |
| `instructions`   | Text         | Exam instructions                         |
| `instructionsAr` | Text         | Arabic instructions                       |
| `createdAt`      | Timestamp    | Creation timestamp                        |
| `updatedAt`      | Timestamp    | Last update timestamp                     |

### Grades Table (Enhanced for Exams)

| Field            | Type         | Description                          |
| ---------------- | ------------ | ------------------------------------ |
| `id`             | UUID         | Primary key                          |
| `schoolId`       | UUID         | Foreign key to Schools               |
| `studentId`      | UUID         | Foreign key to Students              |
| `subjectId`      | UUID         | Foreign key to Subjects              |
| `academicYearId` | UUID         | Foreign key to AcademicYears         |
| `teacherId`      | UUID         | Foreign key to Users (teacher)       |
| `examId`         | UUID         | **Foreign key to Exams** (NEW)       |
| `gradingScaleId` | UUID         | Foreign key to GradingScales         |
| `examType`       | String(50)   | Type of exam                         |
| `score`          | Decimal(5,2) | Student's score                      |
| `gradeLabel`     | String(20)   | Letter grade (e.g., "A+")            |
| `gradeLabelAr`   | String(20)   | Arabic letter grade (NEW)            |
| `gpaValue`       | Decimal(3,2) | GPA value (NEW)                      |
| `remarks`        | Text         | Teacher's remarks (enhanced to Text) |
| `remarksAr`      | Text         | Arabic remarks (NEW)                 |
| `createdAt`      | Timestamp    | Creation timestamp                   |
| `updatedAt`      | Timestamp    | Last update timestamp                |

---

## API Endpoints

### Base URL

```
/api/v1/exams
```

### Authentication

All endpoints require JWT authentication (`@ApiBearerAuth('JWT-auth')`)

---

### 1. **Create Exam**

```http
POST /api/v1/exams
```

**Authorization:** `Superadmin`, `Admin`, `Teacher`

**Request Body:**

```json
{
  "title": "Mathematics Final Exam",
  "titleAr": "الامتحان النهائي للرياضيات",
  "description": "Final examination covering all chapters",
  "descriptionAr": "الامتحان النهائي يشمل جميع الفصول",
  "examType": "Final",
  "subjectId": "uuid-here",
  "classId": "uuid-here",
  "teacherId": "uuid-here",
  "academicYearId": "uuid-here",
  "schoolId": "uuid-here",
  "examDate": "2025-12-15T09:00:00Z",
  "duration": 120,
  "totalMarks": 100,
  "passingMarks": 50,
  "gradingScaleId": "uuid-here",
  "instructions": "Please bring calculator and ID card",
  "instructionsAr": "يرجى إحضار آلة حاسبة وبطاقة الهوية"
}
```

**Response:** `201 Created`

```json
{
  "id": "uuid-here",
  "schoolId": "uuid-here",
  "schoolName": "Al-Noor International School",
  "subjectId": "uuid-here",
  "subjectName": "Mathematics",
  "subjectNameAr": "الرياضيات",
  "classId": "uuid-here",
  "className": "Grade 10 - A",
  "teacherId": "uuid-here",
  "teacherName": "Ahmed Hassan",
  "academicYearId": "uuid-here",
  "academicYearName": "2024-2025",
  "examType": "Final",
  "title": "Mathematics Final Exam",
  "titleAr": "الامتحان النهائي للرياضيات",
  "examDate": "2025-12-15T09:00:00Z",
  "duration": 120,
  "totalMarks": 100,
  "passingMarks": 50,
  "gradingScaleId": "uuid-here",
  "isUpcoming": true,
  "isCompleted": false,
  "createdAt": "2025-11-10T18:00:00Z",
  "updatedAt": "2025-11-10T18:00:00Z"
}
```

**Validation:**

- `passingMarks` must not exceed `totalMarks`
- `subject` and `class` must belong to the school
- `gradingScale` (if provided) must belong to the school

---

### 2. **Get All Exams**

```http
GET /api/v1/exams?page=1&limit=10&search=Math&upcomingOnly=true
```

**Authorization:** `Superadmin`, `Admin`, `Teacher`

**Query Parameters:**

- `page` (number, default: 1)
- `limit` (number, default: 10, max: 100)
- `search` (string) - Search in title/description
- `schoolId` (UUID) - Filter by school
- `subjectId` (UUID) - Filter by subject
- `classId` (UUID) - Filter by class
- `teacherId` (UUID) - Filter by teacher
- `academicYearId` (UUID) - Filter by academic year
- `examType` (enum) - Filter by exam type
- `fromDate` (ISO 8601) - Filter from date
- `toDate` (ISO 8601) - Filter to date
- `upcomingOnly` (boolean, default: false) - Show only upcoming exams
- `sortBy` (string, default: 'examDate') - Sort field
- `sortOrder` ('asc'|'desc', default: 'asc') - Sort order
- `includeRelations` (boolean, default: false) - Include related data

**Response:** `200 OK`

```json
{
  "exams": [
    {
      "id": "uuid-here",
      "title": "Mathematics Final Exam",
      "examDate": "2025-12-15T09:00:00Z",
      "isUpcoming": true,
      "...": "..."
    }
  ],
  "meta": {
    "total": 25,
    "page": 1,
    "limit": 10,
    "totalPages": 3,
    "hasNextPage": true,
    "hasPreviousPage": false
  }
}
```

---

### 3. **Get Exam by ID**

```http
GET /api/v1/exams/:id
```

**Authorization:** `Superadmin`, `Admin`, `Teacher`

**Response:** `200 OK` (Full exam details with counts)

---

### 4. **Update Exam**

```http
PATCH /api/v1/exams/:id
```

**Authorization:** `Superadmin`, `Admin`, `Teacher`

**Request Body:** (All fields optional)

```json
{
  "title": "Updated Exam Title",
  "examDate": "2025-12-20T10:00:00Z",
  "totalMarks": 120
}
```

**Response:** `200 OK`

---

### 5. **Delete Exam**

```http
DELETE /api/v1/exams/:id
```

**Authorization:** `Superadmin`, `Admin`

**Response:** `200 OK`

```json
{
  "message": "Exam deleted successfully"
}
```

**Restrictions:**

- Cannot delete exam with recorded results
- Must delete all results first

---

### 6. **Get Upcoming Exams by Class**

```http
GET /api/v1/exams/upcoming/class/:classId
```

**Authorization:** `Superadmin`, `Admin`, `Teacher`

**Response:** `200 OK` (Array of upcoming exams for the class)

---

### 7. **Get Upcoming Exams by Student**

```http
GET /api/v1/exams/upcoming/student/:studentId
```

**Authorization:** `Superadmin`, `Admin`, `Teacher`, `Student`

**Response:** `200 OK` (Array of upcoming exams for the student's class)

---

### 8. **Record Single Student Result**

```http
POST /api/v1/exams/:id/results/single
```

**Authorization:** `Superadmin`, `Admin`, `Teacher`

**Request Body:**

```json
{
  "studentId": "uuid-here",
  "score": 85.5,
  "remarks": "Good performance",
  "remarksAr": "أداء جيد",
  "gradingScaleId": "uuid-here"
}
```

**Response:** `201 Created`

```json
{
  "id": "uuid-here",
  "examId": "uuid-here",
  "examTitle": "Mathematics Final Exam",
  "studentId": "uuid-here",
  "studentName": "Ali Ahmed",
  "score": 85.5,
  "totalMarks": 100,
  "percentage": 85.5,
  "gradeLabel": "A",
  "gradeLabelAr": "أ",
  "gpaValue": 3.7,
  "passed": true,
  "remarks": "Good performance",
  "remarksAr": "أداء جيد",
  "createdAt": "2025-11-10T18:00:00Z",
  "updatedAt": "2025-11-10T18:00:00Z"
}
```

**Features:**

- Automatic grade calculation using grading scale
- GPA calculation
- Pass/Fail determination
- Updates existing result if already recorded

**Validation:**

- Score cannot exceed total marks
- Student must belong to the exam's class

---

### 9. **Record Bulk Student Results**

```http
POST /api/v1/exams/:id/results/bulk
```

**Authorization:** `Superadmin`, `Admin`, `Teacher`

**Request Body:**

```json
{
  "results": [
    {
      "studentId": "uuid-1",
      "score": 85.5,
      "remarks": "Good performance"
    },
    {
      "studentId": "uuid-2",
      "score": 92,
      "remarks": "Excellent work"
    }
  ],
  "gradingScaleId": "uuid-here"
}
```

**Response:** `201 Created`

```json
{
  "successCount": 2,
  "failedCount": 0,
  "results": [
    {
      "id": "uuid-here",
      "studentId": "uuid-1",
      "score": 85.5,
      "...": "..."
    }
  ],
  "errors": []
}
```

**Features:**

- Process multiple results in one request
- Partial success handling (continues on errors)
- Detailed error reporting

---

### 10. **Get Exam Results**

```http
GET /api/v1/exams/:id/results
```

**Authorization:** `Superadmin`, `Admin`, `Teacher`

**Response:** `200 OK` (Array of all results for the exam, ordered by score)

---

### 11. **Get Exam Statistics**

```http
GET /api/v1/exams/:id/statistics
```

**Authorization:** `Superadmin`, `Admin`, `Teacher`

**Response:** `200 OK`

```json
{
  "examId": "uuid-here",
  "totalStudents": 30,
  "attendedStudents": 28,
  "passedStudents": 25,
  "failedStudents": 3,
  "passRate": 89.29,
  "averageScore": 78.5,
  "highestScore": 98,
  "lowestScore": 42
}
```

---

## Usage Examples

### Example 1: Create Exam with Grading Scale

```bash
curl -X POST http://localhost:8000/api/v1/exams \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Physics Midterm Exam",
    "titleAr": "امتحان نصف الترم - الفيزياء",
    "examType": "Midterm",
    "subjectId": "subject-uuid",
    "classId": "class-uuid",
    "examDate": "2025-12-10T09:00:00Z",
    "duration": 90,
    "totalMarks": 100,
    "passingMarks": 50,
    "gradingScaleId": "scale-uuid"
  }'
```

### Example 2: Record Multiple Results

```bash
curl -X POST http://localhost:8000/api/v1/exams/{examId}/results/bulk \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "results": [
      {"studentId": "student-1", "score": 95},
      {"studentId": "student-2", "score": 87},
      {"studentId": "student-3", "score": 72}
    ]
  }'
```

### Example 3: Get Upcoming Exams

```bash
curl -X GET "http://localhost:8000/api/v1/exams?upcomingOnly=true&classId=class-uuid" \
  -H "Authorization: Bearer YOUR_TOKEN"
```

---

## Integration with Grading Scales

The Exams module seamlessly integrates with the Grading Scales module for automatic grade calculation:

### Workflow:

1. **Create Exam** with optional `gradingScaleId`
2. **Record Result** with student score
3. **Automatic Calculation:**
   - Calculate percentage: `(score / totalMarks) * 100`
   - Find matching grade in grading scale
   - Assign letter grade (e.g., "A+")
   - Assign GPA value (e.g., 4.0)
   - Determine pass/fail

### Example:

```typescript
// Exam: totalMarks = 100, gradingScaleId = "scale-uuid"
// Result: studentScore = 92

// Automatic calculation:
// percentage = 92%
// grade = "A" (from scale: 90-94.99%)
// gradeAr = "أ"
// gpaValue = 3.7
// passed = true
```

---

## Error Handling

### Common Errors

1. **404 Not Found**

   ```json
   {
     "statusCode": 404,
     "message": "Exam with ID xxx not found"
   }
   ```

2. **400 Bad Request - Invalid Marks**

   ```json
   {
     "statusCode": 400,
     "message": "Passing marks cannot exceed total marks"
   }
   ```

3. **400 Bad Request - Score Exceeded**

   ```json
   {
     "statusCode": 400,
     "message": "Score cannot exceed total marks (100)"
   }
   ```

4. **400 Bad Request - Cannot Delete**

   ```json
   {
     "statusCode": 400,
     "message": "Cannot delete exam with recorded results. Please delete 25 result(s) first."
   }
   ```

5. **404 Not Found - Student Not in Class**
   ```json
   {
     "statusCode": 404,
     "message": "Student with ID xxx not found in class yyy"
   }
   ```

---

## Best Practices

### 1. **Always Use Grading Scales**

- Link exams to grading scales for automatic grade calculation
- Ensures consistency across all exams
- Reduces manual work

### 2. **Bulk Result Recording**

- Use bulk endpoints for recording multiple results
- Handles partial failures gracefully
- More efficient than individual requests

### 3. **Multi-Language Support**

- Always provide both English and Arabic titles
- Include instructions in both languages
- Improves accessibility

### 4. **Validation Before Submission**

- Ensure `passingMarks <= totalMarks`
- Verify all foreign keys exist
- Check student belongs to the class

### 5. **Use Upcoming Exams Endpoints**

- Efficient querying for upcoming exams
- Pre-filtered and sorted
- Better UX for students and teachers

---

## Security & Access Control

### Role-Based Permissions

| Action          | Superadmin | Admin | Teacher | Student  | Parent     |
| --------------- | ---------- | ----- | ------- | -------- | ---------- |
| Create Exam     | ✅         | ✅    | ✅      | ❌       | ❌         |
| Update Exam     | ✅         | ✅    | ✅      | ❌       | ❌         |
| Delete Exam     | ✅         | ✅    | ❌      | ❌       | ❌         |
| View Exams      | ✅         | ✅    | ✅      | ❌       | ❌         |
| Record Results  | ✅         | ✅    | ✅      | ❌       | ❌         |
| View Results    | ✅         | ✅    | ✅      | ✅ (own) | ✅ (child) |
| View Statistics | ✅         | ✅    | ✅      | ❌       | ❌         |
| Upcoming Exams  | ✅         | ✅    | ✅      | ✅ (own) | ✅ (child) |

### School-Based Access

- **Admins/Teachers** can only access exams in their own school
- **Superadmins** can access exams in all schools
- **Students** can only see their own upcoming exams

---

## Future Enhancements

### Planned Features

1. **Exam Questions Management**
   - Add questions to exams
   - Question types (MCQ, Essay, True/False)
   - Automatic scoring for MCQs

2. **Exam Templates**
   - Save exam configurations as templates
   - Reuse templates for recurring exams
   - Share templates across schools

3. **Advanced Analytics**
   - Grade distribution charts
   - Performance trends
   - Subject-wise comparison

4. **Notifications**
   - Upcoming exam reminders
   - Result notifications
   - Grade publication alerts

5. **Integration Enhancements**
   - Link to attendance system
   - Integration with homework module
   - Calendar integration

---

## Related Modules

- **Grading Scales Module**: Automatic grade calculation
- **Grades Module**: Student grade records
- **Subjects Module**: Exam subjects
- **Classes Module**: Exam classes
- **Teachers Module**: Exam teachers
- **Students Module**: Exam participants
- **Academic Years Module**: Exam academic context

---

## Troubleshooting

### Problem: "Cannot delete exam with results"

**Solution:**

- Delete all grade records associated with the exam first
- Or, keep the exam and mark it as inactive instead

### Problem: "Score cannot exceed total marks"

**Solution:**

- Verify the score is within 0 to totalMarks range
- Check if totalMarks is set correctly for the exam

### Problem: "Student not found in class"

**Solution:**

- Ensure student is assigned to the exam's class
- Verify student has not been deleted (soft delete)
- Check student's classId matches exam's classId

### Problem: "No grade found for score"

**Solution:**

- Ensure grading scale covers the full 0-100 range
- Check that score falls within at least one grade item's range
- Verify grading scale is properly configured

---

## Support

For issues or questions about the Exams module:

1. Check the API documentation at `/api/docs`
2. Review the test cases in the module
3. Contact the development team

---

**Module Status:** ✅ Production Ready  
**Last Updated:** November 10, 2025  
**Version:** 1.0.0
