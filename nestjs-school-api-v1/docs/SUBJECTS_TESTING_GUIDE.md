# Subjects Module - Testing Guide

## Quick Start

This guide provides step-by-step instructions for testing the Subjects module via Swagger UI.

## Prerequisites

1. Backend server running (`npm run start:dev`)
2. Swagger UI accessible at `http://localhost:3000/api`
3. Valid JWT token (login as ADMIN or PRINCIPAL)
4. At least one school created in the system

## Test Scenarios

### 1. Create a Subject

**Endpoint:** `POST /subjects`  
**Auth:** ADMIN or PRINCIPAL  
**Required:** Bearer Token

**Request Body:**

```json
{
  "schoolId": "your-school-uuid",
  "name": "Mathematics",
  "nameAr": "الرياضيات",
  "code": "MATH101",
  "description": "Core mathematics curriculum covering algebra and geometry"
}
```

**Expected Response:** `201 Created`

```json
{
  "id": "subject-uuid",
  "schoolId": "your-school-uuid",
  "name": "Mathematics",
  "nameAr": "الرياضيات",
  "code": "MATH101",
  "description": "Core mathematics curriculum covering algebra and geometry",
  "isDeleted": false,
  "deletedAt": null,
  "deletedBy": null,
  "createdAt": "2025-11-02T...",
  "updatedAt": "2025-11-02T..."
}
```

**Test Cases:**

- ✅ Valid subject creation
- ❌ Duplicate code (should return 409 Conflict)
- ❌ Duplicate name (should return 409 Conflict)
- ❌ Invalid school ID (should return 404 Not Found)
- ❌ Missing required fields (should return 400 Bad Request)

---

### 2. List All Subjects

**Endpoint:** `GET /subjects`  
**Auth:** ADMIN, PRINCIPAL, or TEACHER  
**Required:** Bearer Token

**Query Parameters:**

```
?schoolId=your-school-uuid
&search=Math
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
      "id": "subject-uuid",
      "schoolId": "your-school-uuid",
      "name": "Mathematics",
      "nameAr": "الرياضيات",
      "code": "MATH101",
      "description": "Core mathematics curriculum",
      "isDeleted": false,
      "createdAt": "2025-11-02T...",
      "updatedAt": "2025-11-02T..."
    }
  ],
  "total": 1,
  "page": 1,
  "limit": 10,
  "totalPages": 1
}
```

**Test Cases:**

- ✅ List all subjects without filters
- ✅ Filter by schoolId
- ✅ Search by name/code
- ✅ Sort by different fields (name, code, createdAt, updatedAt)
- ✅ Pagination (different page numbers and limits)

---

### 3. Get Subject by ID

**Endpoint:** `GET /subjects/:id`  
**Auth:** ADMIN, PRINCIPAL, or TEACHER  
**Required:** Bearer Token

**Expected Response:** `200 OK`

```json
{
  "id": "subject-uuid",
  "schoolId": "your-school-uuid",
  "name": "Mathematics",
  "nameAr": "الرياضيات",
  "code": "MATH101",
  "description": "Core mathematics curriculum",
  "isDeleted": false,
  "deletedAt": null,
  "deletedBy": null,
  "createdAt": "2025-11-02T...",
  "updatedAt": "2025-11-02T..."
}
```

**Test Cases:**

- ✅ Valid subject ID
- ❌ Invalid/non-existent ID (should return 404 Not Found)
- ❌ Deleted subject ID (should return 404 Not Found)

---

### 4. Update a Subject

**Endpoint:** `PATCH /subjects/:id`  
**Auth:** ADMIN or PRINCIPAL  
**Required:** Bearer Token

**Request Body:**

```json
{
  "name": "Advanced Mathematics",
  "nameAr": "الرياضيات المتقدمة",
  "code": "MATH201",
  "description": "Advanced mathematics covering calculus and statistics"
}
```

**Expected Response:** `200 OK`

```json
{
  "id": "subject-uuid",
  "schoolId": "your-school-uuid",
  "name": "Advanced Mathematics",
  "nameAr": "الرياضيات المتقدمة",
  "code": "MATH201",
  "description": "Advanced mathematics covering calculus and statistics",
  "isDeleted": false,
  "createdAt": "2025-11-02T...",
  "updatedAt": "2025-11-02T..."
}
```

**Test Cases:**

- ✅ Update name only
- ✅ Update code only
- ✅ Update all fields
- ❌ Update to duplicate code (should return 409 Conflict)
- ❌ Update to duplicate name (should return 409 Conflict)
- ❌ Invalid subject ID (should return 404 Not Found)

---

### 5. Delete a Subject (Soft Delete)

**Endpoint:** `DELETE /subjects/:id`  
**Auth:** ADMIN or PRINCIPAL  
**Required:** Bearer Token

**Expected Response:** `200 OK`

```json
{
  "id": "subject-uuid",
  "schoolId": "your-school-uuid",
  "name": "Mathematics",
  "code": "MATH101",
  "isDeleted": true,
  "deletedAt": "2025-11-02T...",
  "deletedBy": "user-uuid",
  "createdAt": "2025-11-02T...",
  "updatedAt": "2025-11-02T..."
}
```

**Test Cases:**

- ✅ Delete unused subject
- ❌ Delete subject in use (assigned to classes) - should return 400 Bad Request
- ❌ Delete subject with exams - should return 400 Bad Request
- ❌ Delete subject with homework - should return 400 Bad Request
- ❌ Delete subject with timetable entries - should return 400 Bad Request
- ❌ Invalid subject ID (should return 404 Not Found)

---

### 6. Restore a Deleted Subject

**Endpoint:** `POST /subjects/:id/restore`  
**Auth:** ADMIN or PRINCIPAL  
**Required:** Bearer Token

**Expected Response:** `200 OK`

```json
{
  "id": "subject-uuid",
  "schoolId": "your-school-uuid",
  "name": "Mathematics",
  "code": "MATH101",
  "isDeleted": false,
  "deletedAt": null,
  "deletedBy": null,
  "createdAt": "2025-11-02T...",
  "updatedAt": "2025-11-02T..."
}
```

**Test Cases:**

- ✅ Restore deleted subject
- ❌ Restore non-deleted subject (should return 400 Bad Request)
- ❌ Restore when code conflicts with existing subject (should return 409 Conflict)
- ❌ Restore when name conflicts with existing subject (should return 409 Conflict)
- ❌ Invalid subject ID (should return 404 Not Found)

---

### 7. Check School Access

**Endpoint:** `GET /subjects/:id/check-access?schoolId=your-school-uuid`  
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
- ❌ Invalid subject ID (should return 404 Not Found)

---

### 8. Get Subjects by School

**Endpoint:** `GET /subjects/school/:schoolId`  
**Auth:** ADMIN, PRINCIPAL, or TEACHER  
**Required:** Bearer Token

**Expected Response:** `200 OK`

```json
[
  {
    "id": "subject-uuid-1",
    "schoolId": "your-school-uuid",
    "name": "Mathematics",
    "code": "MATH101",
    "isDeleted": false,
    "createdAt": "2025-11-02T...",
    "updatedAt": "2025-11-02T..."
  },
  {
    "id": "subject-uuid-2",
    "schoolId": "your-school-uuid",
    "name": "Science",
    "code": "SCI101",
    "isDeleted": false,
    "createdAt": "2025-11-02T...",
    "updatedAt": "2025-11-02T..."
  }
]
```

**Test Cases:**

- ✅ Get all subjects for a school (sorted by name)
- ✅ Empty array for school with no subjects
- ❌ Invalid school ID (should return empty array or 404)

---

## Sample Test Data

Create these subjects for comprehensive testing:

```json
[
  {
    "schoolId": "your-school-uuid",
    "name": "Mathematics",
    "nameAr": "الرياضيات",
    "code": "MATH101",
    "description": "Core mathematics curriculum"
  },
  {
    "schoolId": "your-school-uuid",
    "name": "Science",
    "nameAr": "العلوم",
    "code": "SCI101",
    "description": "General science curriculum"
  },
  {
    "schoolId": "your-school-uuid",
    "name": "English Language",
    "nameAr": "اللغة الإنجليزية",
    "code": "ENG101",
    "description": "English language and literature"
  },
  {
    "schoolId": "your-school-uuid",
    "name": "Arabic Language",
    "nameAr": "اللغة العربية",
    "code": "ARA101",
    "description": "Arabic language and literature"
  },
  {
    "schoolId": "your-school-uuid",
    "name": "History",
    "nameAr": "التاريخ",
    "code": "HIST101",
    "description": "World and regional history"
  }
]
```

## Authorization Testing

### As ADMIN/PRINCIPAL

- ✅ Should be able to create subjects
- ✅ Should be able to update subjects
- ✅ Should be able to delete subjects
- ✅ Should be able to restore subjects
- ✅ Should be able to read subjects

### As TEACHER

- ❌ Should NOT be able to create subjects (403 Forbidden)
- ❌ Should NOT be able to update subjects (403 Forbidden)
- ❌ Should NOT be able to delete subjects (403 Forbidden)
- ❌ Should NOT be able to restore subjects (403 Forbidden)
- ✅ Should be able to read subjects

### Without Authentication

- ❌ All endpoints should return 401 Unauthorized

## School Access Control Testing

1. Create subjects for School A
2. Login as user from School B
3. Try to access School A's subjects
4. Should be blocked by `@RequireSchoolAccess` guard

## Common Error Responses

### 400 Bad Request

```json
{
  "statusCode": 400,
  "message": "Subject is in use and cannot be deleted",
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
  "message": "Subject with ID \"xxx\" not found",
  "error": "Not Found"
}
```

### 409 Conflict

```json
{
  "statusCode": 409,
  "message": "Subject with code \"MATH101\" already exists in this school",
  "error": "Conflict"
}
```

## Performance Testing

Test with large datasets:

1. Create 100+ subjects
2. Test pagination performance
3. Test search performance
4. Test sorting performance

## Notes

- Always use valid UUIDs for IDs
- Ensure school exists before creating subjects
- Test both English and Arabic names
- Verify soft delete behavior (deleted subjects don't appear in listings)
- Check that restored subjects are immediately available
- Verify that code and name uniqueness is case-insensitive

## Troubleshooting

### "Subject not found" after creation

- Check if the subject was soft-deleted
- Verify you're using the correct ID

### "Conflict" when creating unique subject

- Check for existing subjects with same code/name (case-insensitive)
- Check if a deleted subject has the same code/name (restore it first)

### "Cannot delete subject"

- Subject is in use by classes, exams, homework, or timetables
- Use the error message to identify which module is using it

### "Forbidden" error

- Check your user role
- Verify JWT token is valid
- Ensure you have the required permissions

## Next Steps

After testing the Subjects module:

1. Proceed to implement the **Classes** module
2. Test integration between Subjects and Classes
3. Implement ClassSubjects for subject-class assignments
