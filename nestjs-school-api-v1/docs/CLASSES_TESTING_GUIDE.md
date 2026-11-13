# Classes Module - Testing Guide

## Quick Start

This guide provides step-by-step instructions for testing the Classes module via Swagger UI.

## Prerequisites

1. Backend server running (`npm run start:dev`)
2. Swagger UI accessible at `http://localhost:3000/api`
3. Valid JWT token (login as ADMIN or PRINCIPAL)
4. At least one school created in the system
5. At least one grade level created for the school

## Test Scenarios

### 1. Create a Class

**Endpoint:** `POST /classes`  
**Auth:** ADMIN or PRINCIPAL  
**Required:** Bearer Token

**Request Body:**

```json
{
  "schoolId": "your-school-uuid",
  "name": "Class 1-A",
  "nameAr": "الصف 1-أ",
  "gradeLevelId": "your-grade-level-uuid",
  "maxStudents": 35,
  "minStudents": 10
}
```

**Expected Response:** `201 Created`

```json
{
  "id": "class-uuid",
  "schoolId": "your-school-uuid",
  "name": "Class 1-A",
  "nameAr": "الصف 1-أ",
  "gradeLevelId": "your-grade-level-uuid",
  "maxStudents": 35,
  "minStudents": 10,
  "isDeleted": false,
  "deletedAt": null,
  "deletedBy": null,
  "createdAt": "2025-11-02T...",
  "updatedAt": "2025-11-02T..."
}
```

**Test Cases:**

- ✅ Valid class creation
- ❌ Duplicate name in same school (should return 409 Conflict)
- ❌ Invalid school ID (should return 404 Not Found)
- ❌ Invalid grade level ID (should return 404 Not Found)
- ❌ Grade level from different school (should return 400 Bad Request)
- ❌ minStudents > maxStudents (should return 400 Bad Request)
- ❌ maxStudents < 1 (should return 400 Bad Request)
- ❌ minStudents < 0 (should return 400 Bad Request)

---

### 2. List All Classes

**Endpoint:** `GET /classes`  
**Auth:** ADMIN, PRINCIPAL, or TEACHER  
**Required:** Bearer Token

**Query Parameters:**

```
?schoolId=your-school-uuid
&gradeLevelId=your-grade-level-uuid
&search=Class 1
&page=1
&limit=10
&sortBy=name
&sortOrder=asc
```

**Expected Response:** `200 OK`

```json
{
  "data": [
    {
      "id": "class-uuid",
      "schoolId": "your-school-uuid",
      "name": "Class 1-A",
      "nameAr": "الصف 1-أ",
      "gradeLevelId": "your-grade-level-uuid",
      "maxStudents": 35,
      "minStudents": 10,
      "isDeleted": false,
      "createdAt": "2025-11-02T...",
      "updatedAt": "2025-11-02T...",
      "gradeLevels": {
        "id": "grade-level-uuid",
        "name": "Grade 1",
        "nameAr": "الصف الأول",
        "code": "G1"
      },
      "studentCount": 25
    }
  ],
  "total": 1,
  "page": 1,
  "limit": 10,
  "totalPages": 1
}
```

**Test Cases:**

- ✅ List all classes without filters
- ✅ Filter by schoolId
- ✅ Filter by gradeLevelId
- ✅ Search by name
- ✅ Sort by different fields (name, createdAt, updatedAt)
- ✅ Pagination (different page numbers and limits)

---

### 3. Get Class by ID

**Endpoint:** `GET /classes/:id`  
**Auth:** ADMIN, PRINCIPAL, or TEACHER  
**Required:** Bearer Token

**Expected Response:** `200 OK`

```json
{
  "id": "class-uuid",
  "schoolId": "your-school-uuid",
  "name": "Class 1-A",
  "nameAr": "الصف 1-أ",
  "gradeLevelId": "your-grade-level-uuid",
  "maxStudents": 35,
  "minStudents": 10,
  "isDeleted": false,
  "createdAt": "2025-11-02T...",
  "updatedAt": "2025-11-02T...",
  "gradeLevels": {
    "id": "grade-level-uuid",
    "name": "Grade 1",
    "nameAr": "الصف الأول",
    "code": "G1"
  },
  "studentCount": 25
}
```

**Test Cases:**

- ✅ Valid class ID
- ❌ Invalid/non-existent ID (should return 404 Not Found)
- ❌ Deleted class ID (should return 404 Not Found)

---

### 4. Update a Class

**Endpoint:** `PATCH /classes/:id`  
**Auth:** ADMIN or PRINCIPAL  
**Required:** Bearer Token

**Request Body:**

```json
{
  "name": "Class 1-B",
  "nameAr": "الصف 1-ب",
  "maxStudents": 40,
  "minStudents": 15
}
```

**Expected Response:** `200 OK`

```json
{
  "id": "class-uuid",
  "schoolId": "your-school-uuid",
  "name": "Class 1-B",
  "nameAr": "الصف 1-ب",
  "gradeLevelId": "your-grade-level-uuid",
  "maxStudents": 40,
  "minStudents": 15,
  "isDeleted": false,
  "createdAt": "2025-11-02T...",
  "updatedAt": "2025-11-02T..."
}
```

**Test Cases:**

- ✅ Update name only
- ✅ Update capacity only
- ✅ Update all fields
- ❌ Update to duplicate name (should return 409 Conflict)
- ❌ Reduce maxStudents below current enrollment (should return 400 Bad Request)
- ❌ Set minStudents > maxStudents (should return 400 Bad Request)
- ❌ Invalid class ID (should return 404 Not Found)

---

### 5. Check Class Capacity

**Endpoint:** `GET /classes/:id/capacity`  
**Auth:** ADMIN, PRINCIPAL, or TEACHER  
**Required:** Bearer Token

**Expected Response:** `200 OK`

```json
{
  "currentStudents": 25,
  "maxStudents": 35,
  "minStudents": 10,
  "availableSlots": 10,
  "isFull": false,
  "meetsMinimum": true
}
```

**Test Cases:**

- ✅ Check capacity for class with students
- ✅ Check capacity for empty class
- ✅ Check capacity for full class (isFull should be true)
- ✅ Check capacity for class below minimum (meetsMinimum should be false)
- ❌ Invalid class ID (should return 404 Not Found)

---

### 6. Check if Class Can Accept Students

**Endpoint:** `GET /classes/:id/can-accept-students?count=5`  
**Auth:** ADMIN, PRINCIPAL, or TEACHER  
**Required:** Bearer Token

**Expected Response:** `200 OK`

```json
{
  "canAccept": true
}
```

**Test Cases:**

- ✅ Check if can accept 1 student (default)
- ✅ Check if can accept N students
- ✅ Check when class is full (should return false)
- ✅ Check when class has limited slots
- ❌ Invalid class ID (should return 404 Not Found)

---

### 7. Delete a Class (Soft Delete)

**Endpoint:** `DELETE /classes/:id`  
**Auth:** ADMIN or PRINCIPAL  
**Required:** Bearer Token

**Expected Response:** `200 OK`

```json
{
  "id": "class-uuid",
  "schoolId": "your-school-uuid",
  "name": "Class 1-A",
  "isDeleted": true,
  "deletedAt": "2025-11-02T...",
  "deletedBy": "user-uuid",
  "createdAt": "2025-11-02T...",
  "updatedAt": "2025-11-02T..."
}
```

**Test Cases:**

- ✅ Delete empty class
- ❌ Delete class with students (should return 400 Bad Request with message)
- ❌ Invalid class ID (should return 404 Not Found)

---

### 8. Restore a Deleted Class

**Endpoint:** `POST /classes/:id/restore`  
**Auth:** ADMIN or PRINCIPAL  
**Required:** Bearer Token

**Expected Response:** `200 OK`

```json
{
  "id": "class-uuid",
  "schoolId": "your-school-uuid",
  "name": "Class 1-A",
  "isDeleted": false,
  "deletedAt": null,
  "deletedBy": null,
  "createdAt": "2025-11-02T...",
  "updatedAt": "2025-11-02T..."
}
```

**Test Cases:**

- ✅ Restore deleted class
- ❌ Restore non-deleted class (should return 400 Bad Request)
- ❌ Restore when name conflicts with existing class (should return 409 Conflict)
- ❌ Restore when grade level no longer exists (should return 404 Not Found)
- ❌ Invalid class ID (should return 404 Not Found)

---

### 9. Get Classes by School

**Endpoint:** `GET /classes/school/:schoolId`  
**Auth:** ADMIN, PRINCIPAL, or TEACHER  
**Required:** Bearer Token

**Expected Response:** `200 OK`

```json
[
  {
    "id": "class-uuid-1",
    "schoolId": "your-school-uuid",
    "name": "Class 1-A",
    "gradeLevelId": "grade-level-uuid",
    "maxStudents": 35,
    "minStudents": 10,
    "isDeleted": false,
    "createdAt": "2025-11-02T...",
    "updatedAt": "2025-11-02T..."
  },
  {
    "id": "class-uuid-2",
    "schoolId": "your-school-uuid",
    "name": "Class 1-B",
    "gradeLevelId": "grade-level-uuid",
    "maxStudents": 35,
    "minStudents": 10,
    "isDeleted": false,
    "createdAt": "2025-11-02T...",
    "updatedAt": "2025-11-02T..."
  }
]
```

**Test Cases:**

- ✅ Get all classes for a school (sorted by name)
- ✅ Empty array for school with no classes
- ❌ Invalid school ID (should return empty array or 404)

---

### 10. Get Classes by Grade Level

**Endpoint:** `GET /classes/grade-level/:gradeLevelId`  
**Auth:** ADMIN, PRINCIPAL, or TEACHER  
**Required:** Bearer Token

**Expected Response:** `200 OK` (same structure as above)

**Test Cases:**

- ✅ Get all classes for a grade level
- ✅ Empty array for grade level with no classes

---

### 11. Check School Access

**Endpoint:** `GET /classes/:id/check-access?schoolId=your-school-uuid`  
**Auth:** ADMIN, PRINCIPAL, or TEACHER  
**Required:** Bearer Token

**Expected Response:** `200 OK`

```json
{
  "hasAccess": true
}
```

**Test Cases:**

- ✅ Check access with matching schoolId (should return true)
- ✅ Check access with different schoolId (should return false)
- ❌ Invalid class ID (should return 404 Not Found)

---

## Sample Test Data

Create these classes for comprehensive testing:

```json
[
  {
    "schoolId": "your-school-uuid",
    "name": "Class 1-A",
    "nameAr": "الصف 1-أ",
    "gradeLevelId": "grade-1-uuid",
    "maxStudents": 35,
    "minStudents": 10
  },
  {
    "schoolId": "your-school-uuid",
    "name": "Class 1-B",
    "nameAr": "الصف 1-ب",
    "gradeLevelId": "grade-1-uuid",
    "maxStudents": 35,
    "minStudents": 10
  },
  {
    "schoolId": "your-school-uuid",
    "name": "Class 2-A",
    "nameAr": "الصف 2-أ",
    "gradeLevelId": "grade-2-uuid",
    "maxStudents": 40,
    "minStudents": 15
  },
  {
    "schoolId": "your-school-uuid",
    "name": "Class 3-A",
    "nameAr": "الصف 3-أ",
    "gradeLevelId": "grade-3-uuid",
    "maxStudents": 30,
    "minStudents": 12
  }
]
```

## Capacity Testing Workflow

### Scenario: Enroll Students and Monitor Capacity

1. **Create a class with max 5 students:**

```json
POST /classes
{
  "schoolId": "school-uuid",
  "name": "Test Class",
  "gradeLevelId": "grade-uuid",
  "maxStudents": 5,
  "minStudents": 2
}
```

2. **Check initial capacity:**

```
GET /classes/{classId}/capacity

Response:
{
  "currentStudents": 0,
  "maxStudents": 5,
  "minStudents": 2,
  "availableSlots": 5,
  "isFull": false,
  "meetsMinimum": false
}
```

3. **Enroll 3 students** (via Students module)

4. **Check capacity again:**

```
GET /classes/{classId}/capacity

Response:
{
  "currentStudents": 3,
  "maxStudents": 5,
  "minStudents": 2,
  "availableSlots": 2,
  "isFull": false,
  "meetsMinimum": true
}
```

5. **Try to reduce max capacity to 2:**

```
PATCH /classes/{classId}
{
  "maxStudents": 2
}

Response: 400 Bad Request
"Cannot set max capacity to 2. Class currently has 3 students."
```

6. **Check if can accept 3 more students:**

```
GET /classes/{classId}/can-accept-students?count=3

Response:
{
  "canAccept": false
}
```

7. **Check if can accept 2 more students:**

```
GET /classes/{classId}/can-accept-students?count=2

Response:
{
  "canAccept": true
}
```

## Authorization Testing

### As ADMIN/PRINCIPAL

- ✅ Should be able to create classes
- ✅ Should be able to update classes
- ✅ Should be able to delete classes
- ✅ Should be able to restore classes
- ✅ Should be able to read classes

### As TEACHER

- ❌ Should NOT be able to create classes (403 Forbidden)
- ❌ Should NOT be able to update classes (403 Forbidden)
- ❌ Should NOT be able to delete classes (403 Forbidden)
- ❌ Should NOT be able to restore classes (403 Forbidden)
- ✅ Should be able to read classes
- ✅ Should be able to check capacity

### Without Authentication

- ❌ All endpoints should return 401 Unauthorized

## School Access Control Testing

1. Create classes for School A
2. Login as user from School B
3. Try to access School A's classes
4. Should be blocked by `@RequireSchoolAccess` guard

## Common Error Responses

### 400 Bad Request

```json
{
  "statusCode": 400,
  "message": "Cannot delete class. It has 25 enrolled student(s). Please reassign students first.",
  "error": "Bad Request"
}
```

### 401 Unauthorized

```json
{
  "statusCode": 401,
  "message": "Unauthorized"
}
```

### 403 Forbidden

```json
{
  "statusCode": 403,
  "message": "Forbidden resource",
  "error": "Forbidden"
}
```

### 404 Not Found

```json
{
  "statusCode": 404,
  "message": "Class with ID \"xxx\" not found",
  "error": "Not Found"
}
```

### 409 Conflict

```json
{
  "statusCode": 409,
  "message": "Class with name \"Class 1-A\" already exists in this school",
  "error": "Conflict"
}
```

## Performance Testing

Test with large datasets:

1. Create 100+ classes across multiple grade levels
2. Test pagination performance
3. Test search performance
4. Test sorting performance
5. Test filtering by school and grade level

## Integration Testing with Students Module

1. Create a class
2. Enroll students (via Students module)
3. Check capacity updates
4. Try to delete class with students (should fail)
5. Try to reduce max capacity below enrollment (should fail)
6. Reassign students to another class
7. Delete the now-empty class (should succeed)

## Notes

- Always use valid UUIDs for IDs
- Ensure school and grade level exist before creating classes
- Test both English and Arabic names
- Verify soft delete behavior (deleted classes don't appear in listings)
- Check that restored classes are immediately available
- Verify that name uniqueness is case-insensitive
- Test capacity constraints thoroughly before student enrollment

## Troubleshooting

### "Class not found" after creation

- Check if the class was soft-deleted
- Verify you're using the correct ID

### "Conflict" when creating unique class

- Check for existing classes with same name (case-insensitive)
- Check if a deleted class has the same name (restore it first)

### "Cannot delete class"

- Class has enrolled students
- Reassign students to another class first

### "Grade level does not belong to school"

- Verify grade level exists
- Ensure grade level's schoolId matches the class's schoolId

### "Forbidden" error

- Check your user role
- Verify JWT token is valid
- Ensure you have the required permissions

## Next Steps

After testing the Classes module:

1. Proceed to implement the **Teachers** module
2. Test integration between Classes and Teachers
3. Implement ClassSubjects for subject-teacher-class assignments
4. Test complete academic structure workflow

## Quick Test Checklist

- [ ] Create class with valid data
- [ ] Create class with duplicate name (should fail)
- [ ] List classes with pagination
- [ ] Filter classes by school
- [ ] Filter classes by grade level
- [ ] Search classes by name
- [ ] Get class by ID
- [ ] Update class name
- [ ] Update class capacity
- [ ] Check class capacity
- [ ] Check if can accept students
- [ ] Try to delete class with students (should fail)
- [ ] Delete empty class
- [ ] Restore deleted class
- [ ] Get classes by school
- [ ] Get classes by grade level
- [ ] Test as different roles (ADMIN, PRINCIPAL, TEACHER)
- [ ] Test school access control
