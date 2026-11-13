# Students Module – Full Technical Documentation

## 1. Purpose of the Students Module

The **Students module** is the **core business module** of the school system.

It represents the **student identity as a business entity** and acts as the central hub for:

- Attendance
- Grades & Exams
- Fees & Payments
- Activities
- Academic progress

> ❗ The Students module owns the **student lifecycle**, not who can access students.

---

## 2. Core Architectural Principles

### 2.1 Student = Persona (Critical Decision)

- A **Student** is a **Persona**, not a Role
- Students can authenticate and log in
- JWT contains:
  - `personas: ['Student']`
  - `activePersona: 'Student'`

This allows:

- Student self-access
- Parent-child linking
- Persona-based guards

---

### 2.2 Module Independence (Very Important)

The Students module is **fully independent**.

It MUST NOT:

- Know which teacher teaches which student
- Enforce teacher-class ownership
- Implement subject-level logic

Those responsibilities belong to:

- Classes Module
- Subjects Module

> **Students Module provides data; other modules decide access context.**

---

## 3. Responsibilities

### The Students Module MUST:

- Create and manage student records
- Maintain student lifecycle and status
- Support bulk operations
- Provide raw student statistics
- Enforce data integrity (school, grade, class existence)

### The Students Module MUST NOT:

- Decide teacher access to students
- Contain authentication logic
- Implement authorization checks beyond persona/role

---

## 4. Student Lifecycle & Status Model

### 4.1 Student Status Flow

```
Pending → Active → Suspended → Graduated / Transferred → Archived
```

### 4.2 Status Rules

- **Pending**: Student created but not fully enrolled
- **Active**: Actively studying
- **Suspended**: Temporarily blocked
- **Graduated**: Completed education
- **Transferred**: Moved to another school
- **Archived**: Historical record (read-only)

Bulk operations may change status following these rules.

---

## 5. Access Model (Roles vs Personas)

### 5.1 Roles (Authorization)

| Role       | Access Scope |
| ---------- | ------------ |
| Superadmin | All schools  |
| Admin      | Own school   |
| Manager    | Own school   |

### 5.2 Personas (Business Context)

| Persona | Access                           |
| ------- | -------------------------------- |
| Student | Read self only                   |
| Parent  | Read linked children             |
| Teacher | Read students via Classes Module |

> ⚠️ Teacher access is contextual and NOT enforced in Students Module.

---

## 6. Controller Design Rules

### 6.1 Authorization

Controllers must use **ONLY**:

```ts
@Auth({ roles?: [...], personas?: [...] })
```

❌ Do NOT use:

- `@Roles()`
- `@RequireSchoolAccess()`

---

### 6.2 Controller Responsibilities

Controllers should:

- Validate DTOs
- Pass `studentId` to service

Controllers must NOT:

- Compare roles manually
- Check class ownership

---

## 7. Students API Specification

### 7.1 Create Student

**Endpoint**

```
POST /students
```

**Access**

- Roles: Admin, Superadmin

**Rules**

- User must exist
- School must exist
- Grade level must exist
- One student per user per school

---

### 7.2 List Students

**Endpoint**

```
GET /students
```

**Access**

- Admin, Superadmin

**Filters**

- schoolId
- classId
- gradeLevelId
- status
- search (name, email)

---

### 7.3 Get Student by ID

**Endpoint**

```
GET /students/{id}
```

**Access**

- Admin, Superadmin
- Student (self)
- Parent (linked child)

---

### 7.4 Update Student

**Endpoint**

```
PATCH /students/{id}
```

**Access**

- Admin, Superadmin

---

### 7.5 Soft Delete Student

**Endpoint**

```
DELETE /students/{id}
```

**Behavior**

- Sets `isDeleted = true`

---

### 7.6 Restore Student

**Endpoint**

```
PATCH /students/{id}/restore
```

---

## 8. Bulk Operations

### 8.1 Bulk Delete

```
POST /students/bulk-delete
```

- Limited to 100 students
- Soft delete

---

### 8.2 Bulk Update Status

```
POST /students/bulk-update-status
```

- Used for graduation, suspension

---

### 8.3 Bulk Assign Class

```
POST /students/bulk-assign-class
```

- Validates class existence
- Validates grade compatibility

---

### 8.4 Bulk Promote

```
POST /students/bulk-promote
```

- Eligibility rules optional
- Transaction-based

---

## 9. Statistics & Analytics

### 9.1 Student Statistics

```
GET /students/{id}/stats
```

Provides:

- Attendance summary
- Academic performance
- Financial overview
- Behavioral indicators
- Activities

---

### 9.2 Dashboard Statistics

```
GET /students/stats/dashboard
```

Provides:

- Student counts by status
- Grade-level distribution
- Academic & financial overview

Results should be cached (TTL 5–10 minutes).

---

## 10. Service Layer Rules

- All business logic lives in `StudentsService`
- Prisma queries must always filter `isDeleted = false`
- Transactions must be used for bulk operations

---

## 11. Error Handling

| Case              | Error           |
| ----------------- | --------------- |
| Student not found | 404 Not Found   |
| Invalid operation | 400 Bad Request |
| Duplicate student | 409 Conflict    |

---

## 12. Integration Points

### With Users Module

- Student linked to User
- Persona = Student

### With Classes Module

- Class assignment
- Teacher access handled there

### With Parents Module

- Parent-Student relationship

---

## 13. Migration & Refactor Notes (IMPORTANT)

### Remove Deprecated Decorators

❌ Remove:

- `@Roles()`
- `@RequireSchoolAccess()`

### Replace With

```ts
@Auth({ roles: ['Admin', 'Superadmin'] })
```

---

## 14. Final Notes for Claude Code

- Follow this document strictly
- Keep Students module independent
- Do not implement teacher ownership logic here
- Respect persona-based access

---

**This document is the single source of truth for the Students module.**
