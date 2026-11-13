# Class Subjects Module - Implementation Guide

## Overview

The **Class Subjects** module manages the assignment of subjects to classes and teachers to those subjects. It provides functionality for single and bulk assignments, updates, deletions, and comprehensive filtering.

## Features Implemented

### 1. Subject-Class Assignment

- ✅ Assign individual subjects to classes
- ✅ Bulk assign multiple subjects to a class
- ✅ Optional teacher assignment during subject assignment
- ✅ Validation to prevent duplicate assignments

### 2. Teacher Assignment

- ✅ Assign teachers to class-subject combinations
- ✅ Update existing teacher assignments
- ✅ Validation that teacher belongs to the same school
- ✅ Validation that teacher record exists and is active

### 3. CRUD Operations

- ✅ Create class-subject assignments
- ✅ Read assignments with filtering
- ✅ Update assignments (change teacher)
- ✅ Delete assignments
- ✅ Pagination support

### 4. Validation & Security

- ✅ School-scoped access control
- ✅ Validate all entities belong to the same school
- ✅ Check for duplicate assignments
- ✅ Ensure referenced entities exist and are active
- ✅ Role-based authorization (ADMIN, PRINCIPAL)

### 5. Querying & Filtering

- ✅ Filter by class ID
- ✅ Filter by subject ID
- ✅ Filter by teacher ID
- ✅ Get all subjects for a specific class
- ✅ Get all classes teaching a specific subject
- ✅ Get teacher's assigned class-subjects

## API Endpoints

### Base URL

```
/schools/:schoolId/class-subjects
```

### 1. Create Single Assignment

```http
POST /schools/:schoolId/class-subjects
Authorization: Bearer <token>
Content-Type: application/json

{
  "classId": "uuid",
  "subjectId": "uuid",
  "teacherId": "uuid" // optional
}
```

**Response:**

```json
{
  "id": "uuid",
  "classId": "uuid",
  "subjectId": "uuid",
  "teacherId": "uuid",
  "schoolId": "uuid",
  "createdAt": "2024-01-15T10:00:00Z",
  "updatedAt": "2024-01-15T10:00:00Z"
}
```

### 2. Bulk Assign Subjects to Class

```http
POST /schools/:schoolId/class-subjects/bulk-assign
Authorization: Bearer <token>
Content-Type: application/json

{
  "classId": "uuid",
  "assignments": [
    {
      "subjectId": "uuid",
      "teacherId": "uuid" // optional
    },
    {
      "subjectId": "uuid"
    }
  ]
}
```

**Response:**

```json
{
  "message": "Successfully assigned 2 subjects to class",
  "created": 2,
  "skipped": 0,
  "assignments": [
    {
      "id": "uuid",
      "classId": "uuid",
      "subjectId": "uuid",
      "teacherId": "uuid",
      "schoolId": "uuid",
      "createdAt": "2024-01-15T10:00:00Z",
      "updatedAt": "2024-01-15T10:00:00Z"
    }
  ]
}
```

### 3. Get All Assignments (with filtering)

```http
GET /schools/:schoolId/class-subjects?classId=uuid&subjectId=uuid&teacherId=uuid&page=1&limit=10
Authorization: Bearer <token>
```

**Response:**

```json
{
  "data": [
    {
      "id": "uuid",
      "classId": "uuid",
      "subjectId": "uuid",
      "teacherId": "uuid",
      "schoolId": "uuid",
      "classes": {
        "id": "uuid",
        "name": "Grade 10-A",
        "nameAr": "الصف العاشر-أ"
      },
      "subjects": {
        "id": "uuid",
        "name": "Mathematics",
        "nameAr": "رياضيات",
        "code": "MATH"
      },
      "teachers": {
        "id": "uuid",
        "users": {
          "fullName": "John Smith",
          "nameAr": "جون سميث"
        }
      },
      "createdAt": "2024-01-15T10:00:00Z",
      "updatedAt": "2024-01-15T10:00:00Z"
    }
  ],
  "total": 25,
  "page": 1,
  "limit": 10,
  "totalPages": 3
}
```

### 4. Get Single Assignment

```http
GET /schools/:schoolId/class-subjects/:id
Authorization: Bearer <token>
```

**Response:**

```json
{
  "id": "uuid",
  "classId": "uuid",
  "subjectId": "uuid",
  "teacherId": "uuid",
  "schoolId": "uuid",
  "classes": {
    "id": "uuid",
    "name": "Grade 10-A",
    "nameAr": "الصف العاشر-أ"
  },
  "subjects": {
    "id": "uuid",
    "name": "Mathematics",
    "nameAr": "رياضيات",
    "code": "MATH"
  },
  "teachers": {
    "id": "uuid",
    "users": {
      "fullName": "John Smith",
      "nameAr": "جون سميث"
    }
  },
  "createdAt": "2024-01-15T10:00:00Z",
  "updatedAt": "2024-01-15T10:00:00Z"
}
```

### 5. Get Subjects for Class

```http
GET /schools/:schoolId/class-subjects/class/:classId/subjects
Authorization: Bearer <token>
```

**Response:**

```json
[
  {
    "id": "uuid",
    "classId": "uuid",
    "subjectId": "uuid",
    "teacherId": "uuid",
    "subjects": {
      "id": "uuid",
      "name": "Mathematics",
      "nameAr": "رياضيات",
      "code": "MATH"
    },
    "teachers": {
      "id": "uuid",
      "users": {
        "fullName": "John Smith",
        "nameAr": "جون سميث"
      }
    }
  }
]
```

### 6. Update Assignment (Change Teacher)

```http
PATCH /schools/:schoolId/class-subjects/:id
Authorization: Bearer <token>
Content-Type: application/json

{
  "teacherId": "new-teacher-uuid"
}
```

**Response:**

```json
{
  "id": "uuid",
  "classId": "uuid",
  "subjectId": "uuid",
  "teacherId": "new-teacher-uuid",
  "schoolId": "uuid",
  "createdAt": "2024-01-15T10:00:00Z",
  "updatedAt": "2024-01-15T12:00:00Z"
}
```

### 7. Delete Assignment

```http
DELETE /schools/:schoolId/class-subjects/:id
Authorization: Bearer <token>
```

**Response:**

```json
{
  "message": "Class subject assignment deleted successfully"
}
```

## Data Model

### ClassSubjects Table

```prisma
model ClassSubjects {
  id        String   @id @default(uuid()) @db.Uuid
  classId   String   @db.Uuid
  subjectId String   @db.Uuid
  teacherId String?  @db.Uuid
  schoolId  String   @db.Uuid
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  classes  Classes  @relation(fields: [classId], references: [id])
  subjects Subjects @relation(fields: [subjectId], references: [id])
  teachers Teachers? @relation(fields: [teacherId], references: [id])
  schools  Schools  @relation(fields: [schoolId], references: [id])

  @@unique([classId, subjectId])
  @@index([schoolId, classId])
  @@index([schoolId, subjectId])
  @@index([schoolId, teacherId])
}
```

## Validation Rules

### 1. Assignment Creation

- ✅ Class must exist and belong to the school
- ✅ Subject must exist and belong to the school
- ✅ Teacher (if provided) must exist and belong to the school
- ✅ No duplicate class-subject combinations
- ✅ All entities must not be soft-deleted

### 2. Bulk Assignment

- ✅ All individual assignment validations apply
- ✅ Skip duplicate assignments (don't fail the entire operation)
- ✅ Return count of created and skipped assignments

### 3. Assignment Update

- ✅ Assignment must exist
- ✅ New teacher (if provided) must exist and belong to the school
- ✅ Cannot change class or subject (delete and create new instead)

### 4. Assignment Deletion

- ✅ Assignment must exist
- ✅ No validation for related records (can delete freely)

## Authorization

### Required Roles

- `SUPERADMIN` - Full access
- `ADMIN` - Full access to their school
- `PRINCIPAL` - Full access to their school

### Guards Applied

- ✅ `JwtAuthGuard` - All endpoints
- ✅ `RolesGuard` - Role-based access
- ✅ `SchoolAccessGuard` - School-scoped access

### Decorator Usage

```typescript
@Auth({
  roles: ['SUPERADMIN', 'ADMIN', 'PRINCIPAL'],
  requireSchoolAccess: true
})
```

## File Structure

```
src/modules/academics/class-subjects/
├── dto/
│   ├── create-class-subject.dto.ts    # Single assignment DTO
│   ├── bulk-assign-subjects.dto.ts    # Bulk assignment DTO
│   ├── update-class-subject.dto.ts    # Update DTO
│   ├── query-class-subjects.dto.ts    # Query/filter DTO
│   └── index.ts                        # DTO exports
├── entities/
│   └── class-subject.entity.ts        # Response entities
├── class-subjects.controller.ts       # API endpoints
├── class-subjects.service.ts          # Business logic
├── class-subjects.module.ts           # Module configuration
└── index.ts                            # Module exports
```

## Business Logic Highlights

### 1. Prevent Duplicate Assignments

```typescript
const existing = await this.prisma.classSubjects.findFirst({
  where: {
    classId: createDto.classId,
    subjectId: createDto.subjectId,
    schoolId,
  },
});

if (existing) {
  throw new ConflictException('This subject is already assigned to this class');
}
```

### 2. Bulk Assignment with Skip

```typescript
// Check for existing assignments
const existingAssignments = await this.prisma.classSubjects.findMany({
  where: {
    classId: bulkDto.classId,
    subjectId: { in: subjectIds },
    schoolId,
  },
});

// Filter out duplicates
const newAssignments = bulkDto.assignments.filter(
  (assignment) => !existingSubjectIds.has(assignment.subjectId),
);
```

### 3. School Validation

```typescript
async validateSchoolAccess(
  schoolId: string,
  classId: string,
  subjectId: string,
  teacherId?: string
): Promise<void> {
  // Validate class
  const classEntity = await this.prisma.classes.findFirst({
    where: { id: classId, schoolId, isDeleted: false },
  });

  // Validate subject
  const subject = await this.prisma.subjects.findFirst({
    where: { id: subjectId, schoolId, isDeleted: false },
  });

  // Validate teacher (if provided)
  if (teacherId) {
    const teacher = await this.prisma.teachers.findFirst({
      where: { id: teacherId, schoolId, isDeleted: false },
    });
  }
}
```

## Error Handling

### Common Errors

| Error Code             | Status | Message                                             |
| ---------------------- | ------ | --------------------------------------------------- |
| `CLASS_NOT_FOUND`      | 404    | Class not found or does not belong to this school   |
| `SUBJECT_NOT_FOUND`    | 404    | Subject not found or does not belong to this school |
| `TEACHER_NOT_FOUND`    | 404    | Teacher not found or does not belong to this school |
| `ASSIGNMENT_NOT_FOUND` | 404    | Class subject assignment not found                  |
| `DUPLICATE_ASSIGNMENT` | 409    | This subject is already assigned to this class      |

## Testing Recommendations

### 1. Unit Tests

- ✅ Test validation logic
- ✅ Test duplicate detection
- ✅ Test bulk assignment filtering
- ✅ Test error handling

### 2. Integration Tests

- ✅ Test full CRUD flow
- ✅ Test bulk assignment with mixed valid/invalid data
- ✅ Test cross-school access prevention
- ✅ Test authorization rules

### 3. E2E Tests

- ✅ Complete assignment workflow
- ✅ Teacher reassignment
- ✅ Filter combinations
- ✅ Pagination

## Usage Examples

### Postman Collection

#### 1. Assign Single Subject

```bash
POST {{baseUrl}}/schools/{{schoolId}}/class-subjects
Authorization: Bearer {{accessToken}}

{
  "classId": "class-uuid",
  "subjectId": "math-uuid",
  "teacherId": "teacher-uuid"
}
```

#### 2. Bulk Assign

```bash
POST {{baseUrl}}/schools/{{schoolId}}/class-subjects/bulk-assign
Authorization: Bearer {{accessToken}}

{
  "classId": "class-uuid",
  "assignments": [
    { "subjectId": "math-uuid", "teacherId": "teacher1-uuid" },
    { "subjectId": "science-uuid", "teacherId": "teacher2-uuid" },
    { "subjectId": "english-uuid" }
  ]
}
```

#### 3. Get Class Subjects

```bash
GET {{baseUrl}}/schools/{{schoolId}}/class-subjects?classId=class-uuid
Authorization: Bearer {{accessToken}}
```

#### 4. Update Teacher

```bash
PATCH {{baseUrl}}/schools/{{schoolId}}/class-subjects/{{assignmentId}}
Authorization: Bearer {{accessToken}}

{
  "teacherId": "new-teacher-uuid"
}
```

## Integration with Other Modules

### Related Modules

- **Classes Module** - Source of class data
- **Subjects Module** - Source of subject data
- **Teachers Module** - Source of teacher data
- **Timetables Module** - Uses class-subject assignments for scheduling
- **Grades Module** - Uses assignments for grade recording
- **Homework Module** - Uses assignments for homework distribution

## Performance Considerations

### 1. Indexes

- ✅ Composite unique index on `(classId, subjectId)`
- ✅ Index on `(schoolId, classId)` for class-based queries
- ✅ Index on `(schoolId, subjectId)` for subject-based queries
- ✅ Index on `(schoolId, teacherId)` for teacher-based queries

### 2. Query Optimization

- ✅ Selective field inclusion in queries
- ✅ Pagination for large result sets
- ✅ Batch validation in bulk operations

### 3. Caching Opportunities

- ⚠️ Cache class-subject mappings (high read, low write)
- ⚠️ Cache teacher assignments per school

## Future Enhancements

### Planned Features

- [ ] Academic year scoping for assignments
- [ ] Subject prerequisites validation
- [ ] Weekly hours/periods per subject
- [ ] Co-teacher support (multiple teachers per subject)
- [ ] Subject grouping (e.g., Science → Physics, Chemistry, Biology)
- [ ] Assignment history/audit log
- [ ] Bulk teacher reassignment
- [ ] Import/export assignments via CSV

## Migration Notes

### Database Migration

```bash
# If schema changes were made
npx prisma migrate dev --name add_class_subjects

# Generate Prisma client
npx prisma generate
```

### Module Registration

```typescript
// app.module.ts
import { ClassSubjectsModule } from './modules/class-subjects/class-subjects.module';

@Module({
  imports: [
    // ... other modules
    ClassSubjectsModule,
  ],
})
export class AppModule {}
```

## Conclusion

The Class Subjects module provides a robust foundation for managing the relationship between classes, subjects, and teachers. It includes:

✅ **Complete CRUD operations**  
✅ **Bulk assignment capabilities**  
✅ **Comprehensive validation**  
✅ **School-scoped security**  
✅ **Flexible filtering and querying**  
✅ **Production-ready error handling**

The module is ready for production use and can be extended with additional features as needed.

---

**Module Status:** ✅ Complete  
**Last Updated:** November 3, 2024  
**Documentation Version:** 1.0
