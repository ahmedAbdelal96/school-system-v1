# Grades Module API Documentation

## 📚 Overview

The **Grades Module** provides comprehensive grade management functionality for educational institutions. It handles grade recording, GPA calculations, performance analytics, and academic transcript generation with full multi-tenancy support.

## 🎯 Key Features

- ✅ **Grade Management** - CRUD operations for individual and bulk grades
- ✅ **Automatic GPA Calculation** - Integration with grading scales
- ✅ **Performance Analytics** - Student, class, and system-wide statistics
- ✅ **Academic Transcripts** - Complete student report generation
- ✅ **Multi-tenancy** - School-based access control and data isolation
- ✅ **Bilingual Support** - Full Arabic and English support
- ✅ **Audit Logging** - Complete tracking of all operations

## 🏗️ API Architecture

### Base URL

```
http://localhost:3000/grades
```

### Authentication

All endpoints require authentication and school access permissions.

### Response Format

```json
{
  "success": true,
  "data": { ... },
  "message": "Operation successful",
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

---

## 📋 API Endpoints

### 1. Create Grade

**Endpoint:** `POST /grades`

**Description:** Create a new grade with automatic GPA calculation

**Request Body:**

```json
{
  "studentId": "uuid",
  "subjectId": "uuid",
  "classId": "uuid",
  "academicYearId": "uuid",
  "teacherId": "uuid",
  "examId": "uuid", // optional
  "gradingScaleId": "uuid", // optional - enables auto GPA
  "gradeType": "Midterm",
  "gradeTypeAr": "نصف السنة",
  "score": 85.5,
  "maxScore": 100, // optional, defaults to 100
  "remarks": "Excellent performance", // optional
  "remarksAr": "أداء ممتاز" // optional
}
```

**Success Response (201):**

```json
{
  "id": "grade-uuid",
  "studentId": "student-uuid",
  "subjectId": "subject-uuid",
  "classId": "class-uuid",
  "examId": "exam-uuid",
  "academicYearId": "year-uuid",
  "teacherId": "teacher-uuid",
  "gradingScaleId": "scale-uuid",
  "gradeType": "Midterm",
  "gradeTypeAr": "نصف السنة",
  "score": 85.5,
  "maxScore": 100,
  "gradeLabel": "B+",
  "gradeLabelAr": "جيد جداً",
  "gpaValue": 3.5,
  "remarks": "Excellent performance",
  "remarksAr": "أداء ممتاز",
  "createdAt": "2024-01-01T00:00:00.000Z",
  "updatedAt": "2024-01-01T00:00:00.000Z"
}
```

**Error Responses:**

- `400 Bad Request` - Invalid input data or validation errors
- `403 Forbidden` - No access to specified school
- `404 Not Found` - Referenced entities (student, subject, etc.) not found

---

### 2. Bulk Create Grades

**Endpoint:** `POST /grades/bulk`

**Description:** Create multiple grades at once with error handling

**Request Body:**

```json
{
  "grades": [
    {
      "studentId": "uuid",
      "subjectId": "uuid",
      "classId": "uuid",
      "academicYearId": "uuid",
      "teacherId": "uuid",
      "gradeType": "Quiz 1",
      "score": 92
    },
    {
      "studentId": "uuid",
      "subjectId": "uuid",
      "classId": "uuid",
      "academicYearId": "uuid",
      "teacherId": "uuid",
      "gradeType": "Quiz 2",
      "score": 88
    }
  ]
}
```

**Success Response (201):**

```json
[
  {
    "id": "grade-1-uuid",
    "studentId": "student-uuid",
    "gradeType": "Quiz 1",
    "score": 92,
    "gradeLabel": "A-",
    "gpaValue": 3.7
  },
  {
    "id": "grade-2-uuid",
    "studentId": "student-uuid",
    "gradeType": "Quiz 2",
    "score": 88,
    "gradeLabel": "B+",
    "gpaValue": 3.3
  }
]
```

**Notes:**

- Returns successfully created grades
- Errors in individual grades are logged but don't stop the process
- Check application logs for detailed error information

---

### 3. Get All Grades

**Endpoint:** `GET /grades`

**Description:** Retrieve grades with pagination, filtering, and search

**Query Parameters:**

- `page` (number, optional): Page number (default: 1)
- `limit` (number, optional): Items per page (default: 10)
- `search` (string, optional): Search term for grade types
- `sortBy` (string, optional): Sort field (default: 'createdAt')
- `sortOrder` (string, optional): Sort order ('asc' or 'desc', default: 'desc')
- `studentId` (uuid, optional): Filter by student
- `subjectId` (uuid, optional): Filter by subject
- `classId` (uuid, optional): Filter by class
- `examId` (uuid, optional): Filter by exam
- `academicYearId` (uuid, optional): Filter by academic year
- `teacherId` (uuid, optional): Filter by teacher
- `gradeType` (string, optional): Filter by grade type

**Example Request:**

```
GET /grades?page=1&limit=20&studentId=123e4567-e89b-12d3-a456-426614174000&sortBy=score&sortOrder=desc
```

**Success Response (200):**

```json
{
  "data": [
    {
      "id": "grade-uuid",
      "studentId": "student-uuid",
      "subjectId": "subject-uuid",
      "classId": "class-uuid",
      "gradeType": "Final Exam",
      "score": 95.5,
      "gradeLabel": "A",
      "gpaValue": 4.0,
      "createdAt": "2024-01-01T00:00:00.000Z"
    }
  ],
  "total": 150,
  "page": 1,
  "limit": 20
}
```

---

### 4. Get Single Grade

**Endpoint:** `GET /grades/:id`

**Description:** Retrieve a specific grade by ID

**Path Parameters:**

- `id` (uuid, required): Grade ID

**Success Response (200):**

```json
{
  "id": "grade-uuid",
  "studentId": "student-uuid",
  "subjectId": "subject-uuid",
  "classId": "class-uuid",
  "examId": "exam-uuid",
  "academicYearId": "year-uuid",
  "teacherId": "teacher-uuid",
  "gradeType": "Midterm",
  "score": 85.5,
  "maxScore": 100,
  "gradeLabel": "B+",
  "gpaValue": 3.5,
  "remarks": "Good understanding of concepts",
  "createdAt": "2024-01-01T00:00:00.000Z",
  "updatedAt": "2024-01-01T00:00:00.000Z"
}
```

**Error Responses:**

- `404 Not Found` - Grade not found
- `403 Forbidden` - No access to this grade's school

---

### 5. Update Grade

**Endpoint:** `PATCH /grades/:id`

**Description:** Update an existing grade

**Path Parameters:**

- `id` (uuid, required): Grade ID

**Request Body:** (same as create, all fields optional)

```json
{
  "score": 90,
  "remarks": "Improved performance",
  "gradingScaleId": "new-scale-uuid"
}
```

**Success Response (200):** Updated grade object

---

### 6. Delete Grade

**Endpoint:** `DELETE /grades/:id`

**Description:** Delete a grade

**Path Parameters:**

- `id` (uuid, required): Grade ID

**Success Response (200):**

```json
{
  "message": "Grade deleted successfully"
}
```

---

### 7. Student Grade Aggregation

**Endpoint:** `GET /grades/student/aggregation`

**Description:** Get comprehensive performance analytics for a student

**Query Parameters:**

- `studentId` (uuid, required): Student ID
- `academicYearId` (uuid, optional): Filter by academic year
- `subjectId` (uuid, optional): Filter by subject
- `gradeType` (string, optional): Filter by grade type

**Example Request:**

```
GET /grades/student/aggregation?studentId=123e4567-e89b-12d3-a456-426614174000&academicYearId=456e7890-e89b-12d3-a456-426614174000
```

**Success Response (200):**

```json
{
  "studentId": "student-uuid",
  "studentName": "John Doe",
  "studentNameAr": "جون دو",
  "totalGrades": 25,
  "overallAverage": 87.5,
  "overallGPA": 3.2,
  "subjectGrades": [
    {
      "subjectId": "math-uuid",
      "subjectName": "Mathematics",
      "subjectNameAr": "الرياضيات",
      "totalGrades": 8,
      "averageScore": 92.0,
      "averageGPA": 3.7,
      "latestGrade": "A-"
    },
    {
      "subjectId": "english-uuid",
      "subjectName": "English",
      "subjectNameAr": "الإنجليزية",
      "totalGrades": 6,
      "averageScore": 85.0,
      "averageGPA": 3.0,
      "latestGrade": "B"
    }
  ],
  "academicYearId": "year-uuid",
  "classId": "class-uuid"
}
```

---

### 8. Class Grade Aggregation

**Endpoint:** `GET /grades/class/aggregation`

**Description:** Get performance analytics for an entire class

**Query Parameters:**

- `classId` (uuid, required): Class ID
- `academicYearId` (uuid, optional): Filter by academic year
- `subjectId` (uuid, optional): Filter by subject
- `gradeType` (string, optional): Filter by grade type

**Success Response (200):**

```json
{
  "classId": "class-uuid",
  "className": "Grade 10-A",
  "classNameAr": "الصف العاشر - أ",
  "totalStudents": 30,
  "totalGrades": 750,
  "classAverage": 82.5,
  "classGPA": 2.8,
  "highPerformers": 8,
  "lowPerformers": 3,
  "academicYearId": "year-uuid",
  "subjectId": "subject-uuid"
}
```

---

### 9. Grade Statistics

**Endpoint:** `GET /grades/statistics`

**Description:** Get system-wide grade statistics and distribution

**Query Parameters:**

- `academicYearId` (uuid, optional): Filter by academic year
- `classId` (uuid, optional): Filter by class
- `subjectId` (uuid, optional): Filter by subject
- `gradeType` (string, optional): Filter by grade type

**Success Response (200):**

```json
{
  "totalGrades": 1500,
  "averageScore": 78.5,
  "averageGPA": 2.6,
  "gradeDistribution": {
    "A": 120,
    "B+": 180,
    "B": 250,
    "C+": 200,
    "C": 180,
    "D": 120,
    "F": 50
  },
  "academicYearId": "year-uuid",
  "classId": "class-uuid",
  "subjectId": "subject-uuid"
}
```

---

### 10. Generate Academic Transcript

**Endpoint:** `GET /grades/transcript/:studentId/:academicYearId`

**Description:** Generate a complete academic transcript for a student

**Path Parameters:**

- `studentId` (uuid, required): Student ID
- `academicYearId` (uuid, required): Academic Year ID

**Success Response (200):**

```json
{
  "studentId": "student-uuid",
  "studentName": "John Doe",
  "studentNameAr": "جون دو",
  "schoolName": "Example School",
  "schoolNameAr": "المدرسة التجريبية",
  "academicYear": "2023/2024",
  "className": "Grade 10-A",
  "classNameAr": "الصف العاشر - أ",
  "gradeLevelName": "Grade 10",
  "gradeLevelNameAr": "الصف العاشر",
  "overallGPA": 3.2,
  "overallPercentage": 87.5,
  "totalScore": 2625,
  "maxPossibleScore": 3000,
  "subjects": [
    {
      "subjectId": "math-uuid",
      "subjectName": "Mathematics",
      "subjectNameAr": "الرياضيات",
      "grades": [
        {
          "gradeType": "Quiz 1",
          "score": 95,
          "maxScore": 100,
          "gradeLabel": "A",
          "gpaValue": 4.0
        },
        {
          "gradeType": "Midterm",
          "score": 88,
          "maxScore": 100,
          "gradeLabel": "B+",
          "gpaValue": 3.5
        },
        {
          "gradeType": "Final",
          "score": 92,
          "maxScore": 100,
          "gradeLabel": "A-",
          "gpaValue": 3.7
        }
      ],
      "totalScore": 275,
      "maxPossibleScore": 300,
      "percentage": 91.7,
      "averageGPA": 3.7
    }
  ],
  "generatedAt": "2024-01-01T00:00:00.000Z",
  "remarks": "Excellent academic performance",
  "remarksAr": "أداء أكاديمي ممتاز"
}
```

---

## 🔧 Usage Examples

### JavaScript/TypeScript Client

```javascript
// Create a grade
const newGrade = await fetch('/api/grades', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    Authorization: 'Bearer your-jwt-token',
  },
  body: JSON.stringify({
    studentId: 'student-uuid',
    subjectId: 'subject-uuid',
    classId: 'class-uuid',
    academicYearId: 'year-uuid',
    teacherId: 'teacher-uuid',
    gradeType: 'Midterm',
    score: 85,
    gradingScaleId: 'scale-uuid',
  }),
});

// Get student performance
const studentStats = await fetch(
  '/api/grades/student/aggregation?studentId=student-uuid&academicYearId=year-uuid',
  {
    headers: {
      Authorization: 'Bearer your-jwt-token',
    },
  },
);

// Generate transcript
const transcript = await fetch('/api/grades/transcript/student-uuid/year-uuid', {
  headers: {
    Authorization: 'Bearer your-jwt-token',
  },
});
```

### cURL Examples

```bash
# Create grade
curl -X POST http://localhost:3000/grades \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer your-jwt-token" \
  -d '{
    "studentId": "student-uuid",
    "subjectId": "subject-uuid",
    "classId": "class-uuid",
    "academicYearId": "year-uuid",
    "teacherId": "teacher-uuid",
    "gradeType": "Final Exam",
    "score": 92
  }'

# Get grades with filtering
curl -X GET "http://localhost:3000/grades?page=1&limit=10&studentId=student-uuid" \
  -H "Authorization: Bearer your-jwt-token"

# Get class statistics
curl -X GET "http://localhost:3000/grades/class/aggregation?classId=class-uuid" \
  -H "Authorization: Bearer your-jwt-token"
```

---

## 🔐 Security & Permissions

### Required Permissions

| Endpoint             | Permission      | Description         |
| -------------------- | --------------- | ------------------- |
| `POST /grades`       | `grades:create` | Create new grades   |
| `POST /grades/bulk`  | `grades:create` | Bulk grade creation |
| `GET /grades`        | `grades:read`   | View grades         |
| `GET /grades/:id`    | `grades:read`   | View specific grade |
| `PATCH /grades/:id`  | `grades:update` | Update grades       |
| `DELETE /grades/:id` | `grades:delete` | Delete grades       |
| Analytics endpoints  | `grades:read`   | View analytics      |

### Access Control

- **School Isolation**: Users can only access grades for their assigned school
- **Role-based Access**: Different permissions for teachers, admins, students, parents
- **Data Validation**: All inputs are validated before processing
- **Audit Logging**: All grade operations are logged for compliance

---

## ⚠️ Error Handling

### Common Error Codes

| Status Code | Error Type            | Description                                              |
| ----------- | --------------------- | -------------------------------------------------------- |
| `400`       | Bad Request           | Invalid input data or validation errors                  |
| `401`       | Unauthorized          | Missing or invalid authentication                        |
| `403`       | Forbidden             | Insufficient permissions or school access denied         |
| `404`       | Not Found             | Requested resource not found                             |
| `409`       | Conflict              | Duplicate grade entry for same student/subject/year/type |
| `500`       | Internal Server Error | Server-side processing error                             |

### Error Response Format

```json
{
  "statusCode": 400,
  "message": "Validation failed",
  "error": "Bad Request",
  "details": ["score must be a positive number", "studentId must be a valid UUID"]
}
```

---

## 📊 Business Logic

### GPA Calculation Process

1. **Grading Scale Lookup**: When `gradingScaleId` is provided
2. **Score Range Matching**: Find appropriate grade item for the score
3. **Auto-population**: Set `gradeLabel`, `gradeLabelAr`, and `gpaValue`
4. **Fallback**: Use manual values if no scale provided

### Grade Uniqueness

Grades are unique per student + subject + academic year + grade type to prevent duplicates.

### Score Validation

- Score must be between 0 and maxScore (default: 100)
- GPA values typically range from 0.0 to 4.0
- Automatic validation against grading scale ranges

### Performance Categories

- **High Performers**: GPA ≥ 3.5
- **Low Performers**: GPA < 2.0
- **Passing Grade**: GPA ≥ 2.0 (configurable)

---

## 🔍 Advanced Features

### Search & Filtering

The API supports complex filtering:

- **Text Search**: Search in grade types and student names
- **Multi-field Filtering**: Combine student, subject, class, exam filters
- **Date Range**: Filter by academic year or creation date
- **Score Range**: Filter by score thresholds

### Pagination

All list endpoints support pagination:

- Default page size: 10 items
- Maximum page size: 100 items
- Total count included in responses

### Sorting

Support for multiple sort fields:

- `createdAt`, `score`, `gradeType`, `studentName`
- Ascending and descending order
- Default: Most recent first

### Bulk Operations

Bulk grade creation allows:

- Processing multiple grades in single request
- Individual error handling (one failure doesn't stop others)
- Detailed error logging for troubleshooting

---

## 📈 Performance Considerations

### Database Optimization

- **Indexing**: Optimized indexes on frequently queried fields
- **Pagination**: Prevents large result sets
- **Lazy Loading**: Selective relation loading
- **Query Batching**: Efficient bulk operations

### Caching Strategy

- **Student Aggregations**: Cache for 5-10 minutes
- **Class Statistics**: Cache for 15-30 minutes
- **System Statistics**: Cache for 1 hour

### Rate Limiting

- **Authenticated Users**: 100 requests per minute
- **Bulk Operations**: 10 bulk requests per minute
- **Analytics**: 50 requests per minute

---

## 🧪 Testing

### Unit Tests

```bash
npm run test:unit src/modules/academics/grades
```

### Integration Tests

```bash
npm run test:e2e -- --grep "grades"
```

### API Testing

```bash
# Using Newman (Postman CLI)
newman run grades-api-tests.postman_collection.json
```

---

## 📚 Related Modules

### Dependencies

- **Auth Module**: User authentication and permissions
- **Users Module**: Student, teacher, and parent data
- **Schools Module**: School and academic year management
- **Grading Scales Module**: GPA calculation and scale management
- **Classes Module**: Class and subject assignments
- **Subjects Module**: Subject information
- **Exams Module**: Exam scheduling and management

### Integration Points

- **Student Portal**: Real-time grade viewing
- **Teacher Dashboard**: Grade entry and analytics
- **Parent Portal**: Child performance monitoring
- **Admin Panel**: System-wide analytics and reporting
- **Notification System**: Grade update alerts

---

## 🚀 Future Enhancements

### Planned Features

- **Grade History**: Version control for grade changes
- **Grade Appeals**: Student appeal system for grades
- **Bulk Import/Export**: CSV/Excel integration
- **Advanced Analytics**: ML-based performance predictions
- **Mobile Optimization**: Enhanced mobile API responses
- **Real-time Updates**: WebSocket notifications for grade changes

### API Extensions

- **Grade Comments**: Detailed teacher feedback
- **Grade Categories**: Custom grade type management
- **Weighted Grading**: Different grade type weights
- **Grade Curves**: Class-wide grade adjustments
- **Progress Reports**: Periodic performance summaries

---

## 📞 Support

### Documentation Links

- [API Reference](http://localhost:3000/api/docs)
- [Postman Collection](./grades-api.postman_collection.json)
- [Database Schema](../prisma/schema.prisma)

### Common Issues

**Q: Why can't I create a grade?**
A: Ensure you have `grades:create` permission and access to the student's school.

**Q: GPA values are null?**
A: Provide a `gradingScaleId` or set `gpaValue` manually.

**Q: Bulk creation partially fails?**
A: Check server logs for individual grade errors; process continues for valid grades.

**Q: Performance is slow?**
A: Use pagination, add filters, and check database indexes.

---

_This documentation is automatically generated and kept in sync with the API implementation. Last updated: January 2025_
