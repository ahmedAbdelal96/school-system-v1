# Class Subjects Module - Testing Guide

## Overview

This guide provides comprehensive testing scenarios for the Class Subjects module, covering all endpoints, edge cases, and validation rules.

## Prerequisites

### 1. Setup Test Data

Before testing, ensure you have:

- ✅ Active school account
- ✅ Valid access token (ADMIN or PRINCIPAL role)
- ✅ At least one class created
- ✅ At least three subjects created
- ✅ At least two teacher records

### 2. Environment

```bash
# Start the development server
npm run start:dev

# Base URL
http://localhost:3000/api
```

## Test Scenarios

### 1. Create Single Assignment

#### Test Case 1.1: Valid Assignment (Success)

```http
POST /schools/{{schoolId}}/class-subjects
Authorization: Bearer {{accessToken}}
Content-Type: application/json

{
  "classId": "valid-class-uuid",
  "subjectId": "valid-subject-uuid",
  "teacherId": "valid-teacher-uuid"
}
```

**Expected Response:** `201 Created`

```json
{
  "id": "new-uuid",
  "classId": "valid-class-uuid",
  "subjectId": "valid-subject-uuid",
  "teacherId": "valid-teacher-uuid",
  "schoolId": "school-uuid",
  "createdAt": "2024-01-15T10:00:00Z",
  "updatedAt": "2024-01-15T10:00:00Z"
}
```

#### Test Case 1.2: Assignment Without Teacher (Success)

```http
POST /schools/{{schoolId}}/class-subjects
Authorization: Bearer {{accessToken}}
Content-Type: application/json

{
  "classId": "valid-class-uuid",
  "subjectId": "another-subject-uuid"
}
```

**Expected Response:** `201 Created`

```json
{
  "id": "new-uuid",
  "classId": "valid-class-uuid",
  "subjectId": "another-subject-uuid",
  "teacherId": null,
  "schoolId": "school-uuid",
  "createdAt": "2024-01-15T10:00:00Z",
  "updatedAt": "2024-01-15T10:00:00Z"
}
```

#### Test Case 1.3: Duplicate Assignment (Fail)

```http
POST /schools/{{schoolId}}/class-subjects
Authorization: Bearer {{accessToken}}
Content-Type: application/json

{
  "classId": "valid-class-uuid",
  "subjectId": "already-assigned-subject-uuid"
}
```

**Expected Response:** `409 Conflict`

```json
{
  "statusCode": 409,
  "message": "This subject is already assigned to this class",
  "error": "Conflict"
}
```

#### Test Case 1.4: Invalid Class (Fail)

```http
POST /schools/{{schoolId}}/class-subjects
Authorization: Bearer {{accessToken}}
Content-Type: application/json

{
  "classId": "non-existent-uuid",
  "subjectId": "valid-subject-uuid"
}
```

**Expected Response:** `404 Not Found`

```json
{
  "statusCode": 404,
  "message": "Class with ID \"non-existent-uuid\" not found or does not belong to this school",
  "error": "Not Found"
}
```

#### Test Case 1.5: Invalid Subject (Fail)

```http
POST /schools/{{schoolId}}/class-subjects
Authorization: Bearer {{accessToken}}
Content-Type: application/json

{
  "classId": "valid-class-uuid",
  "subjectId": "non-existent-uuid"
}
```

**Expected Response:** `404 Not Found`

#### Test Case 1.6: Invalid Teacher (Fail)

```http
POST /schools/{{schoolId}}/class-subjects
Authorization: Bearer {{accessToken}}
Content-Type: application/json

{
  "classId": "valid-class-uuid",
  "subjectId": "valid-subject-uuid",
  "teacherId": "non-existent-uuid"
}
```

**Expected Response:** `404 Not Found`

#### Test Case 1.7: Cross-School Access (Fail)

```http
POST /schools/{{schoolId}}/class-subjects
Authorization: Bearer {{accessToken}}
Content-Type: application/json

{
  "classId": "class-from-another-school-uuid",
  "subjectId": "valid-subject-uuid"
}
```

**Expected Response:** `404 Not Found`

### 2. Bulk Assign Subjects

#### Test Case 2.1: Bulk Assign Multiple Subjects (Success)

```http
POST /schools/{{schoolId}}/class-subjects/bulk-assign
Authorization: Bearer {{accessToken}}
Content-Type: application/json

{
  "classId": "valid-class-uuid",
  "assignments": [
    {
      "subjectId": "math-uuid",
      "teacherId": "teacher1-uuid"
    },
    {
      "subjectId": "science-uuid",
      "teacherId": "teacher2-uuid"
    },
    {
      "subjectId": "english-uuid"
    }
  ]
}
```

**Expected Response:** `201 Created`

```json
{
  "message": "Successfully assigned 3 subjects to class",
  "created": 3,
  "skipped": 0,
  "assignments": [
    {
      "id": "uuid-1",
      "classId": "valid-class-uuid",
      "subjectId": "math-uuid",
      "teacherId": "teacher1-uuid",
      "schoolId": "school-uuid",
      "createdAt": "2024-01-15T10:00:00Z",
      "updatedAt": "2024-01-15T10:00:00Z"
    }
    // ... other assignments
  ]
}
```

#### Test Case 2.2: Bulk Assign with Duplicates (Partial Success)

```http
POST /schools/{{schoolId}}/class-subjects/bulk-assign
Authorization: Bearer {{accessToken}}
Content-Type: application/json

{
  "classId": "valid-class-uuid",
  "assignments": [
    {
      "subjectId": "new-subject-uuid",
      "teacherId": "teacher1-uuid"
    },
    {
      "subjectId": "already-assigned-subject-uuid",
      "teacherId": "teacher2-uuid"
    }
  ]
}
```

**Expected Response:** `201 Created`

```json
{
  "message": "Successfully assigned 1 subjects to class. Skipped 1 duplicate(s).",
  "created": 1,
  "skipped": 1,
  "assignments": [
    {
      "id": "new-uuid",
      "classId": "valid-class-uuid",
      "subjectId": "new-subject-uuid",
      "teacherId": "teacher1-uuid",
      "schoolId": "school-uuid",
      "createdAt": "2024-01-15T10:00:00Z",
      "updatedAt": "2024-01-15T10:00:00Z"
    }
  ]
}
```

#### Test Case 2.3: Bulk Assign with Invalid Class (Fail)

```http
POST /schools/{{schoolId}}/class-subjects/bulk-assign
Authorization: Bearer {{accessToken}}
Content-Type: application/json

{
  "classId": "non-existent-uuid",
  "assignments": [
    { "subjectId": "subject1-uuid" }
  ]
}
```

**Expected Response:** `404 Not Found`

#### Test Case 2.4: Empty Assignments Array (Fail)

```http
POST /schools/{{schoolId}}/class-subjects/bulk-assign
Authorization: Bearer {{accessToken}}
Content-Type: application/json

{
  "classId": "valid-class-uuid",
  "assignments": []
}
```

**Expected Response:** `400 Bad Request`

### 3. Get All Assignments

#### Test Case 3.1: Get All Assignments (Success)

```http
GET /schools/{{schoolId}}/class-subjects
Authorization: Bearer {{accessToken}}
```

**Expected Response:** `200 OK`

```json
{
  "data": [
    {
      "id": "uuid",
      "classId": "class-uuid",
      "subjectId": "subject-uuid",
      "teacherId": "teacher-uuid",
      "schoolId": "school-uuid",
      "classes": {
        "id": "class-uuid",
        "name": "Grade 10-A",
        "nameAr": "الصف العاشر-أ"
      },
      "subjects": {
        "id": "subject-uuid",
        "name": "Mathematics",
        "nameAr": "رياضيات",
        "code": "MATH"
      },
      "teachers": {
        "id": "teacher-uuid",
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

#### Test Case 3.2: Filter by Class (Success)

```http
GET /schools/{{schoolId}}/class-subjects?classId={{classId}}
Authorization: Bearer {{accessToken}}
```

**Expected Response:** `200 OK` (only assignments for specified class)

#### Test Case 3.3: Filter by Subject (Success)

```http
GET /schools/{{schoolId}}/class-subjects?subjectId={{subjectId}}
Authorization: Bearer {{accessToken}}
```

**Expected Response:** `200 OK` (only assignments for specified subject)

#### Test Case 3.4: Filter by Teacher (Success)

```http
GET /schools/{{schoolId}}/class-subjects?teacherId={{teacherId}}
Authorization: Bearer {{accessToken}}
```

**Expected Response:** `200 OK` (only assignments for specified teacher)

#### Test Case 3.5: Multiple Filters (Success)

```http
GET /schools/{{schoolId}}/class-subjects?classId={{classId}}&subjectId={{subjectId}}
Authorization: Bearer {{accessToken}}
```

**Expected Response:** `200 OK` (matching both filters)

#### Test Case 3.6: Pagination (Success)

```http
GET /schools/{{schoolId}}/class-subjects?page=2&limit=5
Authorization: Bearer {{accessToken}}
```

**Expected Response:** `200 OK` (page 2 with 5 items)

### 4. Get Single Assignment

#### Test Case 4.1: Get Existing Assignment (Success)

```http
GET /schools/{{schoolId}}/class-subjects/{{assignmentId}}
Authorization: Bearer {{accessToken}}
```

**Expected Response:** `200 OK`

```json
{
  "id": "assignment-uuid",
  "classId": "class-uuid",
  "subjectId": "subject-uuid",
  "teacherId": "teacher-uuid",
  "schoolId": "school-uuid",
  "classes": {
    "id": "class-uuid",
    "name": "Grade 10-A",
    "nameAr": "الصف العاشر-أ"
  },
  "subjects": {
    "id": "subject-uuid",
    "name": "Mathematics",
    "nameAr": "رياضيات",
    "code": "MATH"
  },
  "teachers": {
    "id": "teacher-uuid",
    "users": {
      "fullName": "John Smith",
      "nameAr": "جون سميث"
    }
  },
  "createdAt": "2024-01-15T10:00:00Z",
  "updatedAt": "2024-01-15T10:00:00Z"
}
```

#### Test Case 4.2: Get Non-Existent Assignment (Fail)

```http
GET /schools/{{schoolId}}/class-subjects/non-existent-uuid
Authorization: Bearer {{accessToken}}
```

**Expected Response:** `404 Not Found`

### 5. Get Subjects for Class

#### Test Case 5.1: Get Class Subjects (Success)

```http
GET /schools/{{schoolId}}/class-subjects/class/{{classId}}/subjects
Authorization: Bearer {{accessToken}}
```

**Expected Response:** `200 OK`

```json
[
  {
    "id": "assignment-uuid",
    "classId": "class-uuid",
    "subjectId": "subject-uuid",
    "teacherId": "teacher-uuid",
    "subjects": {
      "id": "subject-uuid",
      "name": "Mathematics",
      "nameAr": "رياضيات",
      "code": "MATH"
    },
    "teachers": {
      "id": "teacher-uuid",
      "users": {
        "fullName": "John Smith",
        "nameAr": "جون سميث"
      }
    }
  }
]
```

#### Test Case 5.2: Get Subjects for Non-Existent Class (Success - Empty Array)

```http
GET /schools/{{schoolId}}/class-subjects/class/non-existent-uuid/subjects
Authorization: Bearer {{accessToken}}
```

**Expected Response:** `200 OK`

```json
[]
```

### 6. Update Assignment

#### Test Case 6.1: Update Teacher (Success)

```http
PATCH /schools/{{schoolId}}/class-subjects/{{assignmentId}}
Authorization: Bearer {{accessToken}}
Content-Type: application/json

{
  "teacherId": "new-teacher-uuid"
}
```

**Expected Response:** `200 OK`

```json
{
  "id": "assignment-uuid",
  "classId": "class-uuid",
  "subjectId": "subject-uuid",
  "teacherId": "new-teacher-uuid",
  "schoolId": "school-uuid",
  "createdAt": "2024-01-15T10:00:00Z",
  "updatedAt": "2024-01-15T12:00:00Z"
}
```

#### Test Case 6.2: Remove Teacher (Success)

```http
PATCH /schools/{{schoolId}}/class-subjects/{{assignmentId}}
Authorization: Bearer {{accessToken}}
Content-Type: application/json

{
  "teacherId": null
}
```

**Expected Response:** `200 OK` (teacherId set to null)

#### Test Case 6.3: Update with Invalid Teacher (Fail)

```http
PATCH /schools/{{schoolId}}/class-subjects/{{assignmentId}}
Authorization: Bearer {{accessToken}}
Content-Type: application/json

{
  "teacherId": "non-existent-uuid"
}
```

**Expected Response:** `404 Not Found`

#### Test Case 6.4: Update Non-Existent Assignment (Fail)

```http
PATCH /schools/{{schoolId}}/class-subjects/non-existent-uuid
Authorization: Bearer {{accessToken}}
Content-Type: application/json

{
  "teacherId": "teacher-uuid"
}
```

**Expected Response:** `404 Not Found`

### 7. Delete Assignment

#### Test Case 7.1: Delete Existing Assignment (Success)

```http
DELETE /schools/{{schoolId}}/class-subjects/{{assignmentId}}
Authorization: Bearer {{accessToken}}
```

**Expected Response:** `200 OK`

```json
{
  "message": "Class subject assignment deleted successfully"
}
```

#### Test Case 7.2: Delete Non-Existent Assignment (Fail)

```http
DELETE /schools/{{schoolId}}/class-subjects/non-existent-uuid
Authorization: Bearer {{accessToken}}
```

**Expected Response:** `404 Not Found`

#### Test Case 7.3: Verify Deletion

```http
GET /schools/{{schoolId}}/class-subjects/{{deletedAssignmentId}}
Authorization: Bearer {{accessToken}}
```

**Expected Response:** `404 Not Found`

### 8. Authorization Tests

#### Test Case 8.1: Without Token (Fail)

```http
GET /schools/{{schoolId}}/class-subjects
```

**Expected Response:** `401 Unauthorized`

#### Test Case 8.2: With Invalid Token (Fail)

```http
GET /schools/{{schoolId}}/class-subjects
Authorization: Bearer invalid-token
```

**Expected Response:** `401 Unauthorized`

#### Test Case 8.3: Wrong Role (Fail)

```http
POST /schools/{{schoolId}}/class-subjects
Authorization: Bearer {{teacherToken}}
Content-Type: application/json

{
  "classId": "class-uuid",
  "subjectId": "subject-uuid"
}
```

**Expected Response:** `403 Forbidden`

#### Test Case 8.4: Cross-School Access (Fail)

```http
GET /schools/{{differentSchoolId}}/class-subjects
Authorization: Bearer {{accessToken}}
```

**Expected Response:** `403 Forbidden` or `404 Not Found`

### 9. Edge Cases

#### Test Case 9.1: Invalid UUID Format

```http
GET /schools/{{schoolId}}/class-subjects/invalid-uuid-format
Authorization: Bearer {{accessToken}}
```

**Expected Response:** `400 Bad Request`

#### Test Case 9.2: Empty Request Body

```http
POST /schools/{{schoolId}}/class-subjects
Authorization: Bearer {{accessToken}}
Content-Type: application/json

{}
```

**Expected Response:** `400 Bad Request`

#### Test Case 9.3: Large Bulk Assignment

```http
POST /schools/{{schoolId}}/class-subjects/bulk-assign
Authorization: Bearer {{accessToken}}
Content-Type: application/json

{
  "classId": "valid-class-uuid",
  "assignments": [
    // 50+ assignments
  ]
}
```

**Expected Response:** `201 Created` (all valid assignments created)

#### Test Case 9.4: Pagination Boundaries

```http
# Page 0
GET /schools/{{schoolId}}/class-subjects?page=0&limit=10
# Expected: Returns page 1

# Negative limit
GET /schools/{{schoolId}}/class-subjects?page=1&limit=-5
# Expected: Returns default limit (10)

# Very large page
GET /schools/{{schoolId}}/class-subjects?page=999999&limit=10
# Expected: Empty data array, correct total count
```

## Postman Collection

### Environment Variables

```json
{
  "baseUrl": "http://localhost:3000/api",
  "schoolId": "your-school-uuid",
  "accessToken": "your-jwt-token",
  "classId": "test-class-uuid",
  "subjectId": "test-subject-uuid",
  "teacherId": "test-teacher-uuid",
  "assignmentId": "test-assignment-uuid"
}
```

### Pre-Request Script (for dynamic UUIDs)

```javascript
// Generate UUID v4
function uuidv4() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
    var r = (Math.random() * 16) | 0,
      v = c == 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

pm.environment.set('newAssignmentId', uuidv4());
```

## Automated Testing Scripts

### Jest E2E Test Example

```typescript
describe('ClassSubjects (e2e)', () => {
  let app: INestApplication;
  let accessToken: string;
  let schoolId: string;
  let classId: string;
  let subjectId: string;
  let teacherId: string;
  let assignmentId: string;

  beforeAll(async () => {
    // Initialize app and get test data
  });

  describe('/class-subjects (POST)', () => {
    it('should create a new assignment', () => {
      return request(app.getHttpServer())
        .post(`/schools/${schoolId}/class-subjects`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          classId,
          subjectId,
          teacherId,
        })
        .expect(201)
        .expect((res) => {
          expect(res.body).toHaveProperty('id');
          expect(res.body.classId).toBe(classId);
          expect(res.body.subjectId).toBe(subjectId);
          expect(res.body.teacherId).toBe(teacherId);
          assignmentId = res.body.id;
        });
    });

    it('should reject duplicate assignment', () => {
      return request(app.getHttpServer())
        .post(`/schools/${schoolId}/class-subjects`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          classId,
          subjectId,
        })
        .expect(409);
    });
  });

  // ... more test suites
});
```

## Performance Testing

### Load Test Scenarios

```bash
# Using Apache Bench (ab)
ab -n 1000 -c 10 -H "Authorization: Bearer ${TOKEN}" \
  http://localhost:3000/api/schools/${SCHOOL_ID}/class-subjects

# Expected: < 200ms response time for 95% of requests
```

### Bulk Assignment Performance

```bash
# Test with 100 assignments
time curl -X POST http://localhost:3000/api/schools/${SCHOOL_ID}/class-subjects/bulk-assign \
  -H "Authorization: Bearer ${TOKEN}" \
  -H "Content-Type: application/json" \
  -d @bulk-assignments-100.json

# Expected: < 2 seconds for 100 assignments
```

## Database Verification

### Check Assignment Count

```sql
SELECT COUNT(*) FROM "classSubjects"
WHERE "schoolId" = 'school-uuid';
```

### Check Duplicate Constraint

```sql
SELECT "classId", "subjectId", COUNT(*)
FROM "classSubjects"
GROUP BY "classId", "subjectId"
HAVING COUNT(*) > 1;
-- Expected: 0 rows (no duplicates)
```

### Check Orphaned Records

```sql
-- Assignments with deleted classes
SELECT cs.* FROM "classSubjects" cs
LEFT JOIN "classes" c ON cs."classId" = c.id
WHERE c.id IS NULL OR c."isDeleted" = true;
-- Expected: 0 rows

-- Assignments with deleted subjects
SELECT cs.* FROM "classSubjects" cs
LEFT JOIN "subjects" s ON cs."subjectId" = s.id
WHERE s.id IS NULL OR s."isDeleted" = true;
-- Expected: 0 rows
```

## Troubleshooting

### Common Issues

1. **409 Conflict on Valid Request**
   - Check if assignment already exists
   - Verify class-subject combination uniqueness

2. **404 on Valid IDs**
   - Ensure entities belong to the same school
   - Check if entities are soft-deleted

3. **Slow Bulk Assignment**
   - Check database indexes
   - Verify validation query efficiency

4. **Missing Relations in Response**
   - Check Prisma include/select configuration
   - Verify database foreign keys

## Test Checklist

### Basic CRUD

- [ ] Create single assignment
- [ ] Create assignment without teacher
- [ ] Get all assignments
- [ ] Get single assignment
- [ ] Update assignment
- [ ] Delete assignment

### Bulk Operations

- [ ] Bulk assign multiple subjects
- [ ] Bulk assign with duplicates (partial success)
- [ ] Bulk assign with invalid data

### Filtering

- [ ] Filter by classId
- [ ] Filter by subjectId
- [ ] Filter by teacherId
- [ ] Combined filters
- [ ] Pagination

### Validation

- [ ] Duplicate assignment prevention
- [ ] Invalid class ID
- [ ] Invalid subject ID
- [ ] Invalid teacher ID
- [ ] Cross-school validation

### Authorization

- [ ] No token
- [ ] Invalid token
- [ ] Wrong role
- [ ] Cross-school access

### Edge Cases

- [ ] Empty assignments array
- [ ] Invalid UUID format
- [ ] Large bulk assignment
- [ ] Pagination boundaries

## Conclusion

This testing guide covers:
✅ All API endpoints  
✅ Success and failure scenarios  
✅ Authorization and validation  
✅ Edge cases and boundaries  
✅ Performance considerations  
✅ Database integrity checks

Follow this guide to ensure complete test coverage for the Class Subjects module.

---

**Guide Version:** 1.0  
**Last Updated:** November 3, 2024
