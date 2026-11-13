# Teacher–Subject Assignment Module – Full Technical Documentation

## 1. Purpose of the Module

The **Teacher–Subject Assignment module** defines **who is qualified and allowed to teach which subject inside a specific school**.

It acts as the **official academic authorization layer** between:

- Teachers
- Subjects

> This module does NOT schedule classes and does NOT assign teachers to classrooms.

---

## 2. Core Business Concepts

### 2.1 Teacher–Subject Assignment

A **TeacherSubject** record represents:

> “Teacher X is allowed to teach Subject Y in School Z”

It may optionally include:

- Qualification level
- Years of experience
- Internal notes

---

### 2.2 Why This Module Exists

This module exists to:

- Validate teacher eligibility
- Control material publishing rights
- Power timetables and class assignments
- Restrict teacher access to subjects

---

## 3. Architectural Decisions (LOCKED)

These rules are final and must not be changed.

---

### 3.1 School Scoped

- Every assignment belongs to exactly **one school**
- No cross-school assignments

---

### 3.2 No Class Binding

- Teacher–Subject assignments are **NOT bound to classes**
- Class-level teaching happens later via **Timetable / ClassSubject modules**

---

### 3.3 Soft Delete Only

```
Active → Archived (soft deleted)
```

- ❌ No hard delete
- ✔️ Restore allowed

---

### 3.4 Activation Flag

Each assignment has:

- `isActive`

Used to:

- Temporarily disable a teacher from teaching a subject
- Preserve history without deletion

---

### 3.5 Uniqueness Constraint

Within the same school:

```
(teacherId, subjectId) must be unique
```

---

## 4. Responsibilities

### The Module MUST:

- Assign teachers to subjects
- Store qualification metadata
- Enable/disable assignments
- Prevent duplicates

### The Module MUST NOT:

- Assign teachers to classes
- Manage schedules
- Perform authorization checks

---

## 5. Data Model (Conceptual)

### TeacherSubject Entity

- id (UUID)
- schoolId
- teacherId
- subjectId

- qualificationLevel?
- yearsOfExperience
- notes?

- isActive
- isDeleted
- deletedAt
- deletedBy

- createdAt
- updatedAt

---

## 6. Authorization Model

Authorization is handled **outside the module** using Guards.

Expected access:

| Role             | Access                           |
| ---------------- | -------------------------------- |
| Admin / Manager  | Full CRUD                        |
| Teacher          | Read own assignments             |
| Student / Parent | Read-only via subject visibility |

The service layer does **NOT** check roles.

---

## 7. School Isolation Rules

- `schoolId` is derived from JWT context
- Only Superadmin may explicitly override school scope

---

## 8. API Specification

### 8.1 Create Teacher–Subject Assignment

```
POST /teacher-subjects
```

Rules:

- Teacher must belong to the school
- Subject must belong to the school
- Duplicate assignments forbidden

---

### 8.2 List Teacher–Subject Assignments

```
GET /teacher-subjects
```

Filters:

- teacherId
- subjectId
- isActive

---

### 8.3 Get Assignment by ID

```
GET /teacher-subjects/{id}
```

---

### 8.4 Update Assignment

```
PATCH /teacher-subjects/{id}
```

Allowed updates:

- qualificationLevel
- yearsOfExperience
- notes
- isActive

---

### 8.5 Soft Delete Assignment

```
DELETE /teacher-subjects/{id}
```

---

### 8.6 Restore Assignment

```
POST /teacher-subjects/{id}/restore
```

---

### 8.7 Get Subjects Taught by Teacher

```
GET /teacher-subjects/teacher/{teacherId}
```

---

### 8.8 Get Teachers for Subject

```
GET /teacher-subjects/subject/{subjectId}
```

---

## 9. Service Layer Rules

- All validations happen in service
- Transactions required for creation
- Soft delete enforced consistently

---

## 10. Integration With Other Modules

This module feeds into:

- Subject Materials (teacher upload rights)
- Timetables
- ClassSubject assignments
- Attendance

Other modules must:

- Treat this module as source of truth
- Never duplicate assignment logic

---

## 11. Migration & Refactor Notes

- Remove class binding logic from legacy systems
- Replace implicit permissions with explicit assignments

---

## 12. Final Notes for Claude Code

- Follow this document strictly
- Do not introduce class-level coupling
- Keep the module independent and reusable

---

**This document is the single source of truth for the Teacher–Subject Assignment module.**
