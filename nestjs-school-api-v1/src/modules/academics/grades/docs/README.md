# Grades Module

## Overview

The Grades Module provides comprehensive grade management functionality for the school management system. It handles grade recording, GPA calculation, aggregation, and transcript generation with multi-tenancy support.

## Features

### ✅ Core CRUD Operations

- **Create Grade** - Record individual grades with automatic GPA calculation
- **Bulk Create** - Create multiple grades at once with error handling
- **Read Grades** - Paginated grade listing with advanced filtering and search
- **Update Grade** - Modify existing grades with GPA recalculation
- **Delete Grade** - Safe grade deletion

### ✅ Advanced Analytics

- **Student Aggregation** - Overall and subject-wise performance statistics
- **Class Aggregation** - Class-wide performance analysis and distribution
- **Grade Statistics** - System-wide grade analytics with distribution charts
- **Transcript Generation** - Complete academic transcripts with detailed breakdowns

### ✅ Smart Features

- **Automatic GPA Calculation** - Integration with Grading Scales for automatic grade labels
- **Multi-tenancy Support** - School-based access control and data isolation
- **Bilingual Support** - Full Arabic and English support
- **Audit Logging** - Complete tracking of all grade operations

## API Endpoints

| Method   | Endpoint                                        | Description                   |
| -------- | ----------------------------------------------- | ----------------------------- |
| `POST`   | `/grades`                                       | Create a new grade            |
| `POST`   | `/grades/bulk`                                  | Create multiple grades        |
| `GET`    | `/grades`                                       | Get all grades (paginated)    |
| `GET`    | `/grades/:id`                                   | Get single grade              |
| `PATCH`  | `/grades/:id`                                   | Update grade                  |
| `DELETE` | `/grades/:id`                                   | Delete grade                  |
| `GET`    | `/grades/student/aggregation`                   | Student performance analytics |
| `GET`    | `/grades/class/aggregation`                     | Class performance analytics   |
| `GET`    | `/grades/statistics`                            | System statistics             |
| `GET`    | `/grades/transcript/:studentId/:academicYearId` | Generate transcript           |

## Business Logic

### Grade Creation Process

1. **Validation** - Validate all related entities (student, subject, class, teacher, etc.)
2. **School Access** - Ensure user has access to the student's school
3. **GPA Calculation** - If grading scale provided, calculate grade label and GPA automatically
4. **Audit Logging** - Log the grade creation operation

### GPA Calculation

When a `gradingScaleId` is provided:

1. Fetch the grading scale and its items
2. Find the appropriate grade range for the score
3. Set `gradeLabel` and `gradeLabelAr` from the scale
4. Set `gpaValue` from the scale item

### Transcript Generation

1. **Student Validation** - Verify student exists and user has access
2. **Grade Aggregation** - Group grades by subject with detailed breakdowns
3. **Statistics Calculation** - Compute overall GPA and performance metrics
4. **PDF Generation** - Create comprehensive academic transcript

## Security

- **School-based Access Control** - Users can only access grades for their school
- **Role-based Permissions** - Different permissions for teachers, admins, students, parents
- **Input Validation** - Comprehensive DTO validation with class-validator
- **SQL Injection Protection** - Parameterized queries with Prisma ORM

## Database Schema

```prisma
model Grades {
  id             String         @id @default(uuid())
  schoolId       String?
  studentId      String?
  subjectId      String?
  classId        String?
  academicYearId String?
  teacherId      String?
  examId         String?
  gradingScaleId String?
  gradeType      String?
  gradeTypeAr    String?
  score          Decimal?
  maxScore       Decimal?       @default(100)
  gradeLabel     String?
  gradeLabelAr   String?
  gpaValue       Decimal?
  remarks        String?
  remarksAr      String?
  createdAt      DateTime?
  updatedAt      DateTime?

  // Relations
  students       Students?
  subjects       Subjects?
  classes        Classes?
  teachers       Teachers?
  exams          Exams?
  academicYears  AcademicYears?
  gradingScales  GradingScales?

  @@unique([studentId, subjectId, academicYearId, gradeType])
  @@index([studentId, academicYearId])
  @@index([subjectId, teacherId])
  @@index([classId])
  @@index([examId])
}
```

## Dependencies

- **PrismaService** - Database operations
- **AppLoggerService** - Audit logging
- **Auth Decorators** - School access control
- **Grading Scales Module** - GPA calculation

## Usage Examples

### Create a Grade

```typescript
const grade = await gradesService.create(
  {
    studentId: 'student-uuid',
    subjectId: 'subject-uuid',
    classId: 'class-uuid',
    academicYearId: 'year-uuid',
    teacherId: 'teacher-uuid',
    gradeType: 'Midterm',
    score: 85,
    gradingScaleId: 'scale-uuid', // Optional - for auto GPA
  },
  userId,
);
```

### Generate Student Transcript

```typescript
const transcript = await gradesService.generateTranscript(
  'student-uuid',
  'academic-year-uuid',
  'school-uuid',
);
```

### Get Class Performance

```typescript
const classStats = await gradesService.getClassAggregation(
  {
    classId: 'class-uuid',
    academicYearId: 'year-uuid',
  },
  'school-uuid',
);
```

## Error Handling

The module provides comprehensive error handling for:

- **Not Found** - Entity not found errors
- **Forbidden** - Access denied errors
- **Bad Request** - Invalid input data
- **Validation** - DTO validation errors

## Performance Optimizations

- **Database Indexing** - Optimized indexes on frequently queried fields
- **Pagination** - Efficient pagination for large datasets
- **Lazy Loading** - Selective relation loading
- **Query Optimization** - Efficient Prisma queries with proper includes

## Testing

The module includes comprehensive test coverage for:

- Unit tests for service methods
- Integration tests for API endpoints
- Error handling scenarios
- Performance benchmarks

## Future Enhancements

- **Grade History Tracking** - Version control for grade changes
- **Bulk Import/Export** - CSV/Excel import functionality
- **Grade Analytics Dashboard** - Advanced reporting and visualization
- **Mobile App Integration** - API optimizations for mobile clients
- **Real-time Notifications** - Instant grade update notifications
