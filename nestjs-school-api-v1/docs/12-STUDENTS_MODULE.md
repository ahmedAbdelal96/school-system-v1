# Students Module Documentation

## Overview

The Students module provides comprehensive CRUD operations for managing student records in the school management system. It follows NestJS best practices and integrates with the Prisma ORM for database operations.

## Module Structure

```
src/modules/people/students/
├── dto/
│   ├── create-student.dto.ts    # Validation for creating students
│   ├── update-student.dto.ts    # Validation for updating students
│   ├── query-students.dto.ts    # Query parameters for filtering/pagination
│   └── index.ts                 # DTO exports
├── entities/
│   └── student.entity.ts        # Student entity for API responses
├── students.controller.ts       # REST API endpoints
├── students.service.ts          # Business logic
├── students.module.ts           # Module configuration
└── index.ts                     # Module exports
```

## Features

### ✅ CRUD Operations

- **Create**: Add new students with validation
- **Read**: Get all students (paginated) or single student by ID
- **Update**: Modify student information
- **Delete**: Soft delete students (preserves data)
- **Restore**: Restore soft-deleted students

### ✅ Business Logic

- Validates user, school, and class existence
- Ensures unique student codes per school
- Prevents duplicate student registrations
- Includes relations (user, school, class)
- Supports soft deletes with audit trail

### ✅ Security

- JWT authentication required
- Role-based access control (RBAC)
- Different permissions for different roles

### ✅ API Features

- Pagination support
- Search functionality
- Filtering by school, class, status
- Sorting capabilities
- Swagger documentation

## API Endpoints

### 1. Create Student

```http
POST /students
Authorization: Bearer {token}
Roles: Admin, SuperAdmin, SchoolAdmin
```

**Request Body:**

```json
{
  "userId": "uuid",
  "schoolId": "uuid",
  "classId": "uuid",
  "code": "STU-2024-001",
  "dateOfBirth": "2010-05-15",
  "gender": "Male",
  "address": "123 Main St, City",
  "nationality": "Egyptian",
  "nationalId": "12345678901234",
  "religion": "Islam",
  "bloodType": "O+",
  "medicalNotes": "No allergies",
  "emergencyContactName": "Parent Name",
  "emergencyContactPhone": "+201234567890",
  "enrollmentDate": "2024-09-01",
  "status": "Active",
  "previousSchool": "Previous School Name",
  "notes": "Additional notes"
}
```

**Response:**

```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "userId": "uuid",
    "schoolId": "uuid",
    "classId": "uuid",
    "code": "STU-2024-001",
    "dateOfBirth": "2010-05-15T00:00:00.000Z",
    "gender": "Male",
    "address": "123 Main St, City",
    "nationality": "Egyptian",
    "nationalId": "12345678901234",
    "religion": "Islam",
    "bloodType": "O+",
    "medicalNotes": "No allergies",
    "emergencyContactName": "Parent Name",
    "emergencyContactPhone": "+201234567890",
    "enrollmentDate": "2024-09-01T00:00:00.000Z",
    "status": "Active",
    "previousSchool": "Previous School Name",
    "notes": "Additional notes",
    "isDeleted": false,
    "createdAt": "2024-01-15T10:30:00.000Z",
    "updatedAt": "2024-01-15T10:30:00.000Z",
    "user": {
      "id": "uuid",
      "fullName": "Student Name",
      "email": "student@example.com",
      "phone": "+201234567890",
      "avatar": "https://..."
    },
    "school": {
      "id": "uuid",
      "name": "School Name",
      "nameAr": "اسم المدرسة"
    },
    "class": {
      "id": "uuid",
      "name": "Class 1A",
      "nameAr": "الصف الأول أ"
    }
  },
  "message": "Student created successfully"
}
```

### 2. Get All Students (with pagination & filters)

```http
GET /students?page=1&limit=10&search=john&schoolId=uuid&classId=uuid&status=Active&sortBy=createdAt&sortOrder=desc
Authorization: Bearer {token}
Roles: Admin, SuperAdmin, SchoolAdmin, Teacher
```

**Response:**

```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "code": "STU-2024-001",
      "dateOfBirth": "2010-05-15T00:00:00.000Z",
      "gender": "Male",
      "status": "Active",
      "user": {
        "id": "uuid",
        "fullName": "Student Name",
        "email": "student@example.com"
      },
      "school": {
        "id": "uuid",
        "name": "School Name"
      },
      "class": {
        "id": "uuid",
        "name": "Class 1A"
      }
    }
  ],
  "meta": {
    "total": 50,
    "page": 1,
    "limit": 10,
    "totalPages": 5,
    "hasNextPage": true,
    "hasPreviousPage": false
  },
  "message": "Students retrieved successfully"
}
```

### 3. Get Student by ID

```http
GET /students/:id
Authorization: Bearer {token}
Roles: Admin, SuperAdmin, SchoolAdmin, Teacher, Student, Parent
```

**Response:**

```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "code": "STU-2024-001",
    "dateOfBirth": "2010-05-15T00:00:00.000Z",
    "gender": "Male",
    "address": "123 Main St",
    "nationality": "Egyptian",
    "status": "Active",
    "user": {
      "id": "uuid",
      "fullName": "Student Name",
      "email": "student@example.com",
      "phone": "+201234567890",
      "avatar": "https://...",
      "status": "Active"
    },
    "school": {
      "id": "uuid",
      "name": "School Name",
      "nameAr": "اسم المدرسة",
      "logo": "https://..."
    },
    "class": {
      "id": "uuid",
      "name": "Class 1A",
      "nameAr": "الصف الأول أ",
      "gradeLevels": {
        "id": "uuid",
        "name": "Grade 1",
        "nameAr": "الصف الأول"
      }
    }
  },
  "message": "Student retrieved successfully"
}
```

### 4. Update Student

```http
PATCH /students/:id
Authorization: Bearer {token}
Roles: Admin, SuperAdmin, SchoolAdmin
```

**Request Body (all fields optional):**

```json
{
  "code": "STU-2024-002",
  "dateOfBirth": "2010-05-15",
  "gender": "Male",
  "address": "New Address",
  "status": "Inactive",
  "classId": "new-class-uuid"
}
```

**Response:**

```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "code": "STU-2024-002",
    "status": "Inactive",
    ...
  },
  "message": "Student updated successfully"
}
```

### 5. Delete Student (Soft Delete)

```http
DELETE /students/:id
Authorization: Bearer {token}
Roles: Admin, SuperAdmin, SchoolAdmin
```

**Response:**

```json
{
  "success": true,
  "message": "Student deleted successfully"
}
```

### 6. Restore Student

```http
PATCH /students/:id/restore
Authorization: Bearer {token}
Roles: Admin, SuperAdmin
```

**Response:**

```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "code": "STU-2024-001",
    "isDeleted": false,
    ...
  },
  "message": "Student restored successfully"
}
```

## Data Validation

### Create Student DTO

All fields except `userId`, `schoolId`, and `classId` are optional:

| Field                 | Type        | Validation                                    | Required |
| --------------------- | ----------- | --------------------------------------------- | -------- |
| userId                | UUID        | Must be valid UUID                            | ✅ Yes   |
| schoolId              | UUID        | Must be valid UUID                            | ✅ Yes   |
| classId               | UUID        | Must be valid UUID                            | ✅ Yes   |
| code                  | String      | Max 50 chars                                  | ❌ No    |
| dateOfBirth           | Date String | ISO 8601 format                               | ❌ No    |
| gender                | String      | Max 20 chars                                  | ❌ No    |
| address               | String      | Max 255 chars                                 | ❌ No    |
| nationality           | String      | Max 50 chars                                  | ❌ No    |
| nationalId            | String      | Max 50 chars                                  | ❌ No    |
| religion              | String      | Max 50 chars                                  | ❌ No    |
| bloodType             | String      | Max 10 chars                                  | ❌ No    |
| medicalNotes          | String      | No limit                                      | ❌ No    |
| emergencyContactName  | String      | Max 100 chars                                 | ❌ No    |
| emergencyContactPhone | String      | Max 20 chars                                  | ❌ No    |
| enrollmentDate        | Date String | ISO 8601 format                               | ❌ No    |
| status                | Enum        | Active/Inactive/Graduated/Suspended/Withdrawn | ❌ No    |
| previousSchool        | String      | Max 200 chars                                 | ❌ No    |
| notes                 | String      | No limit                                      | ❌ No    |

### Query Students DTO

| Field     | Type   | Default   | Description                       |
| --------- | ------ | --------- | --------------------------------- |
| page      | Number | 1         | Page number (min: 1)              |
| limit     | Number | 10        | Items per page (min: 1, max: 100) |
| search    | String | -         | Search in code, user name, email  |
| schoolId  | UUID   | -         | Filter by school                  |
| classId   | UUID   | -         | Filter by class                   |
| status    | Enum   | -         | Filter by status                  |
| sortBy    | String | createdAt | Field to sort by                  |
| sortOrder | Enum   | desc      | Sort order (asc/desc)             |

## Database Relations

The Student entity includes these relations from Prisma:

```prisma
model Students {
  // Relations
  users   Users   @relation(fields: [userId], references: [id])
  schools Schools @relation(fields: [schoolId], references: [id])
  classes Classes @relation(fields: [classId], references: [id])
}
```

## Business Rules

1. **Unique Student Code**: Student code must be unique within each school
2. **One Student Per School**: A user can only be registered as a student once per school
3. **Valid References**: User, School, and Class must exist before creating a student
4. **Soft Delete**: Deleted students are not permanently removed (isDeleted flag)
5. **Audit Trail**: Tracks who deleted a record and when

## Error Responses

### 400 Bad Request

```json
{
  "success": false,
  "message": "Student is not deleted"
}
```

### 404 Not Found

```json
{
  "success": false,
  "message": "Student with ID {id} not found"
}
```

### 409 Conflict

```json
{
  "success": false,
  "message": "Student with code STU-2024-001 already exists in this school"
}
```

## Role Permissions

| Endpoint                    | Admin | SuperAdmin | SchoolAdmin | Teacher | Student | Parent |
| --------------------------- | ----- | ---------- | ----------- | ------- | ------- | ------ |
| POST /students              | ✅    | ✅         | ✅          | ❌      | ❌      | ❌     |
| GET /students               | ✅    | ✅         | ✅          | ✅      | ❌      | ❌     |
| GET /students/:id           | ✅    | ✅         | ✅          | ✅      | ✅      | ✅     |
| PATCH /students/:id         | ✅    | ✅         | ✅          | ❌      | ❌      | ❌     |
| DELETE /students/:id        | ✅    | ✅         | ✅          | ❌      | ❌      | ❌     |
| PATCH /students/:id/restore | ✅    | ✅         | ❌          | ❌      | ❌      | ❌     |

## Usage Examples

### Example 1: Create a Student

```typescript
const createStudentDto: CreateStudentDto = {
  userId: 'user-uuid',
  schoolId: 'school-uuid',
  classId: 'class-uuid',
  code: 'STU-2024-001',
  dateOfBirth: '2010-05-15',
  gender: 'Male',
  nationality: 'Egyptian',
  status: 'Active',
};

const student = await studentsService.create(createStudentDto);
```

### Example 2: Query Students with Filters

```typescript
const query: QueryStudentsDto = {
  page: 1,
  limit: 20,
  schoolId: 'school-uuid',
  classId: 'class-uuid',
  status: 'Active',
  search: 'john',
  sortBy: 'createdAt',
  sortOrder: 'desc',
};

const result = await studentsService.findAll(query);
console.log(`Total: ${result.meta.total}`);
console.log(`Students: ${result.data.length}`);
```

### Example 3: Update Student Class

```typescript
const updateStudentDto: UpdateStudentDto = {
  classId: 'new-class-uuid',
};

const student = await studentsService.update('student-id', updateStudentDto);
```

## Testing

To test the Students module endpoints:

1. **Start the server**:

   ```bash
   npm run start:dev
   ```

2. **Access Swagger UI**:

   ```
   http://localhost:3000/api/docs
   ```

3. **Authenticate**:
   - Use `/auth/login` endpoint
   - Copy the JWT token
   - Click "Authorize" button in Swagger
   - Paste token and authorize

4. **Test Endpoints**:
   - Navigate to "Students" section
   - Try each endpoint with sample data

## Integration with Other Modules

### Dependencies

- **AuthModule**: JWT authentication and RBAC guards
- **PrismaModule**: Database access
- **UsersModule**: User reference validation
- **SchoolsModule**: School reference validation
- **ClassesModule**: Class reference validation

### Related Modules

- **AttendanceModule**: Track student attendance
- **GradesModule**: Manage student grades
- **ParentsModule**: Link students to parents
- **EnrollmentsModule**: Manage course enrollments

## Future Enhancements

- [ ] Bulk student import (CSV/Excel)
- [ ] Student transfer between classes
- [ ] Academic history tracking
- [ ] Document attachment support
- [ ] Student photo management
- [ ] Custom field support
- [ ] Export functionality (PDF/Excel)
- [ ] Advanced search with filters
- [ ] Student dashboard
- [ ] Parent portal integration

## Notes

- All date fields use ISO 8601 format
- Soft deletes preserve data for auditing
- Relations are automatically loaded where needed
- Search is case-insensitive
- Pagination prevents large data loads
- All endpoints require authentication
- Role-based access ensures data security

---

**Module Version**: 1.0.0  
**Created**: 2024-01-15  
**Last Updated**: 2024-01-15  
**Author**: Development Team
