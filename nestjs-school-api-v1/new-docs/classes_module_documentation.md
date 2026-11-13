# Classes Module – Full Technical Documentation

## 1. Purpose of the Classes Module

The **Classes module** represents the **operational grouping of students** inside a school.

A **Class** is the smallest daily-operational unit used for:

- Student grouping
- Attendance
- Timetables
- Exams & homework
- Teacher assignments

> Class ≠ GradeLevel
>
> - GradeLevel = academic level
> - Class = group of students inside that level

---

## 2. Core Business Decisions (LOCKED)

The following decisions are FINAL and must not be changed:

### 2.1 School Scoped

- Every Class belongs to **exactly one school**
- No cross-school classes

---

### 2.2 Grade Level Dependency

- Every Class MUST belong to **one GradeLevel**
- A Class cannot exist without a valid GradeLevel

---

### 2.3 Lifecycle

```
Active → Archived (soft deleted)
```

- ❌ Hard delete is forbidden
- ✔️ Soft delete only
- ✔️ Restore allowed

---

### 2.4 Deletion Rules

- A Class **CANNOT** be deleted if it has active students
- Students must be reassigned first

---

### 2.5 Capacity Rules

Each Class has capacity constraints:

- `maxStudents` ≥ 1
- `minStudents` ≥ 0
- `minStudents ≤ maxStudents`

Additional rules:

- maxStudents cannot be reduced below current student count

---

## 3. Responsibilities

### The Classes Module MUST:

- Create classes
- Update class metadata
- Enforce grade-level ownership
- Enforce capacity rules
- Soft delete & restore classes
- Expose capacity & availability info

### The Classes Module MUST NOT:

- Assign teachers
- Assign subjects
- Manage timetables
- Contain authorization logic

---

## 4. Data Model (Conceptual)

### Class Entity

- id (UUID)
- schoolId
- gradeLevelId
- name
- nameAr
- minStudents
- maxStudents
- isDeleted
- deletedAt
- deletedBy
- createdAt
- updatedAt

---

## 5. Authorization Model

Authorization is handled **outside** the module.

Controllers must use:

```ts
@Auth({ roles: ['Superadmin', 'Admin', 'Manager'] })
```

The module itself:

- Does NOT inspect roles
- Does NOT check permissions

---

## 6. School Isolation Rules

- `schoolId` is derived from JWT context
- Only Superadmin may explicitly pass `schoolId`
- All service queries must be scoped by schoolId

---

## 7. API Specification

### 7.1 Create Class

**Endpoint**

```
POST /classes
```

**Rules**

- GradeLevel must belong to same school
- Class name must be unique per school
- Capacity validated

---

### 7.2 List Classes

**Endpoint**

```
GET /classes
```

**Filters**

- gradeLevelId
- search
- includeDeleted

---

### 7.3 Get Class by ID

**Endpoint**

```
GET /classes/{id}
```

**Behavior**

- Optionally includes student count & grade level

---

### 7.4 Update Class

**Endpoint**

```
PATCH /classes/{id}
```

**Rules**

- Name uniqueness enforced
- Capacity rules enforced
- GradeLevel ownership enforced

---

### 7.5 Soft Delete Class

**Endpoint**

```
DELETE /classes/{id}
```

**Rules**

- Forbidden if class has active students

---

### 7.6 Restore Class

**Endpoint**

```
POST /classes/{id}/restore
```

**Rules**

- GradeLevel must still exist
- Name conflicts prevented

---

### 7.7 Check Class Capacity

**Endpoint**

```
GET /classes/{id}/capacity
```

Returns:

- currentStudents
- maxStudents
- availableSlots
- isFull
- meetsMinimum

---

### 7.8 Can Accept Students

**Endpoint**

```
GET /classes/{id}/can-accept-students?count=3
```

Returns whether class can accept N more students.

---

## 8. Service Layer Rules

- All business validation lives in the service
- Controllers delegate only
- Capacity checks must be consistent

---

## 9. Error Handling

| Scenario             | Error           |
| -------------------- | --------------- |
| Duplicate class name | 409 Conflict    |
| Invalid grade level  | 404 Not Found   |
| Capacity violation   | 400 Bad Request |
| Class not found      | 404 Not Found   |

---

## 10. Integration with Other Modules

Classes are referenced by:

- Students
- Timetables
- Attendance
- Exams

Other modules:

- Must not delete classes
- Must respect capacity rules

---

## 11. Migration & Refactor Notes

From legacy implementations:

- Remove `requireSchoolAccess`
- Remove controller-level authorization logic
- Derive schoolId from JWT context

---

## 12. Final Notes for Claude Code

- Follow this document strictly
- Keep module independent
- Prepare for Teacher–Class mapping in a separate module

---

**This document is the single source of truth for the Classes module.**
