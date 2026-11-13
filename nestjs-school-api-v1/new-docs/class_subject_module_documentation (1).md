# Class–Subject Module – Full Technical Documentation

## 1. Purpose of the Module

The **Class–Subject module** defines **which subjects are taught in which classes** inside a school.

This module represents the **academic curriculum structure at the class level**.

> It answers the question:
> **“What subjects are taught in this class?”**

---

## 2. Core Architectural Principle

⚠️ **This module MUST NOT include teachers.**

Teacher assignment is handled by:

- **Teacher–Subject Assignment Module**
- **Timetable Module (later)**

> Mixing Teacher logic here breaks separation of concerns.

---

## 3. Core Business Decisions (LOCKED)

The following rules are FINAL and must not be changed.

---

### 3.1 School Scoped

- Every Class–Subject record belongs to **exactly one school**
- No cross-school visibility

---

### 3.2 Pure Class–Subject Relationship

A Class–Subject record represents:

```
Class X includes Subject Y
```

It does NOT represent:

- who teaches the subject
- when the subject is taught

---

### 3.3 Uniqueness Constraint

Within the same class:

```
(classId, subjectId) must be unique
```

---

### 3.4 Lifecycle

```
Active → Archived (soft deleted)
```

- ❌ No hard delete
- ✔️ Soft delete only
- ✔️ Restore allowed

---

## 4. Responsibilities

### The Class–Subject Module MUST:

- Assign subjects to classes
- Prevent duplicate assignments
- Support bulk subject assignment
- Soft delete & restore assignments

### The Class–Subject Module MUST NOT:

- Assign teachers
- Contain timetable logic
- Perform authorization checks
- Inspect user roles or personas

---

## 5. Data Model (Conceptual)

### ClassSubject Entity

- id (UUID)
- schoolId
- classId
- subjectId

- isDeleted
- deletedAt
- deletedBy

- createdAt
- updatedAt

---

## 6. Authorization Model

Authorization is handled **outside** the module.

Controllers must use:

```ts
@Auth({ roles: ['Superadmin', 'Admin', 'Manager'] })
```

The service layer:

- Does NOT check roles
- Does NOT read JWT directly

---

## 7. School Isolation Rules

- `schoolId` is derived from JWT context
- Only Superadmin may explicitly pass `schoolId`
- All service queries MUST be scoped by schoolId

---

## 8. API Specification

### 8.1 Assign Subject to Class

```
POST /class-subjects
```

**Rules**

- Class must belong to the school
- Subject must belong to the school
- Duplicate assignments forbidden

---

### 8.2 Bulk Assign Subjects to Class

```
POST /class-subjects/bulk-assign
```

**Rules**

- Operates on one class
- Skips duplicates
- Returns created vs skipped

---

### 8.3 List Class–Subject Assignments

```
GET /class-subjects
```

**Filters**

- classId
- subjectId

---

### 8.4 Get Class–Subject by ID

```
GET /class-subjects/{id}
```

---

### 8.5 Remove Subject from Class (Soft Delete)

```
DELETE /class-subjects/{id}
```

---

### 8.6 Restore Class–Subject Assignment

```
POST /class-subjects/{id}/restore
```

---

### 8.7 Get Subjects for a Class

```
GET /class-subjects/class/{classId}/subjects
```

---

### 8.8 Get Classes for a Subject

```
GET /class-subjects/subject/{subjectId}/classes
```

---

## 9. Service Layer Rules

- All validations live in the service
- All queries are school-scoped
- Bulk operations must be transactional

---

## 10. Error Handling

| Scenario             | Error           |
| -------------------- | --------------- |
| Duplicate assignment | 409 Conflict    |
| Class not found      | 404 Not Found   |
| Subject not found    | 404 Not Found   |
| Cross-school access  | 400 Bad Request |

---

## 11. Integration with Other Modules

Class–Subject feeds into:

- Timetable Module
- Exams Module
- Homework Module
- Attendance Module

Other modules:

- Must not reimplement Class–Subject logic
- Must treat this module as source of truth

---

## 12. Migration & Refactor Notes

From legacy implementations:

- Remove teacherId from Class–Subject table
- Remove authorization checks from service
- Replace hard deletes with soft deletes

---

## 13. Final Notes for Claude Code

- Follow this document strictly
- Do NOT introduce teacher logic
- Keep module focused and minimal

---

**This document is the single source of truth for the Class–Subject module.**
