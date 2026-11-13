# Teachers Module – Full Technical Documentation

## 1. Purpose of the Teachers Module

The **Teachers module** represents the **Teacher persona** in the system.

A Teacher is a **business persona**, not a role.
The module is responsible for managing teacher records and exposing teacher-related data, while **delegating contextual access logic** (classes, subjects, students) to other modules.

This module exists to:

- Manage teacher lifecycle
- Link teachers to the school
- Act as the identity anchor for teaching-related features

---

## 2. Core Architectural Principles

### 2.1 Teacher = Persona (Critical Decision)

- Teacher is a **Persona**, not a Role
- Teacher users can authenticate and log in
- JWT payload contains:

```json
{
  "personas": ["Teacher"],
  "activePersona": "Teacher"
}
```

Roles (Admin, Manager, Superadmin) are used **only for authorization**, not business identity.

---

### 2.2 Strict Module Independence

The Teachers module is intentionally **thin and independent**.

It MUST NOT:

- Decide which students a teacher can access
- Decide which classes a teacher teaches
- Decide which subjects a teacher teaches

Those responsibilities belong to:

- Classes Module
- Subjects Module
- Timetables Module

> **Teachers Module defines who the teacher is, not what they teach.**

---

## 3. Responsibilities

### The Teachers Module MUST:

- Create and manage teacher records
- Enforce one teacher record per user per school
- Maintain teacher lifecycle and status
- Expose teacher identity data to other modules

### The Teachers Module MUST NOT:

- Implement class ownership logic
- Implement subject ownership logic
- Implement student filtering logic
- Contain authorization logic beyond persona/role

---

## 4. Teacher Lifecycle

### 4.1 Lifecycle States

```
Pending → Active → Suspended → Inactive → Archived
```

### 4.2 Lifecycle Rules

- **Pending**: Teacher created but not assigned
- **Active**: Actively teaching
- **Suspended**: Temporarily blocked
- **Inactive**: No longer teaching but retained
- **Archived**: Historical record (read-only)

---

## 5. Access Model (Roles vs Personas)

### 5.1 Roles (Authorization)

| Role            | Scope       |
| --------------- | ----------- |
| Superadmin      | All schools |
| Admin / Manager | Own school  |

### 5.2 Personas (Business Context)

| Persona | Access         |
| ------- | -------------- |
| Teacher | Read self only |

> ⚠️ Teacher access to students is contextual and enforced in other modules.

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
- Delegate logic to service

Controllers must NOT:

- Check class ownership
- Check subject ownership
- Filter students

---

## 7. Teachers API Specification

### 7.1 Create Teacher

**Endpoint**

```
POST /teachers
```

**Access**

- Admin, Superadmin

**Rules**

- User must exist
- User must have Teacher persona
- One teacher record per user per school

---

### 7.2 List Teachers

**Endpoint**

```
GET /teachers
```

**Access**

- Admin, Superadmin

**Filters**

- schoolId
- status
- search

---

### 7.3 Get Teacher by ID

**Endpoint**

```
GET /teachers/{id}
```

**Access**

- Admin, Superadmin
- Teacher (self only)

---

### 7.4 Update Teacher

**Endpoint**

```
PATCH /teachers/{id}
```

**Access**

- Admin, Superadmin

---

### 7.5 Soft Delete Teacher

**Endpoint**

```
DELETE /teachers/{id}
```

---

### 7.6 Restore Teacher

**Endpoint**

```
PATCH /teachers/{id}/restore
```

---

## 8. Integration with Other Modules

### With Classes Module

- Classes module determines which classes a teacher teaches
- Teachers module only exposes teacherId

### With Subjects Module

- Subject-teacher assignment handled externally

### With Students Module

- Teachers module does NOT filter students
- Student access handled via class context

---

## 9. Error Handling

| Case              | Error           |
| ----------------- | --------------- |
| Teacher not found | 404 Not Found   |
| Duplicate teacher | 409 Conflict    |
| Invalid operation | 400 Bad Request |

---

## 10. Migration & Refactor Notes (IMPORTANT)

### Required Refactors

- Treat Teacher as Persona, not Role
- Remove deprecated decorators
- Enforce ownership rules inside service

---

## 11. Final Notes for Claude Code

- Keep Teachers module thin
- Do not introduce class or subject logic
- Enforce strict school isolation
- Use persona-based access only

---

**This document is the single source of truth for the Teachers module.**
