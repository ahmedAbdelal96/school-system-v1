# Parents Module – Full Technical Documentation

## 1. Purpose of the Parents Module

The **Parents module** represents the **Parent persona** in the system and manages all relationships between parents and students.

A Parent is a **business persona**, not a role.
Parents can authenticate, access the system, and view comprehensive information about their linked children.

This module is responsible for:

- Parent lifecycle management
- Linking and unlinking parents to students
- Managing parent–student relationships (Father, Mother, Guardian, etc.)
- Providing parent-centric views of student data

---

## 2. Core Architectural Principles

### 2.1 Parent = Persona (Critical Decision)

- Parent is a **Persona**, not a Role
- Parent users can log in
- JWT payload contains:
  - `personas: ['Parent']`
  - `activePersona: 'Parent'`

Roles (Admin, Manager, Superadmin) are used only for **authorization**, not business identity.

---

### 2.2 School Isolation (Strict Rule)

- Each school is completely isolated
- A Parent can **never**:
  - Be linked to a student from another school
  - View parents or students from another school

All parent–student relationships must satisfy:

```
parent.schoolId === student.schoolId
```

---

### 2.3 Module Independence

The Parents module is **independent**.

It MUST NOT:

- Decide teacher access to parents
- Decide class-based access rules
- Implement authentication logic

Those responsibilities belong to:

- Classes Module
- Students Module
- Auth Module

---

## 3. Responsibilities

### The Parents Module MUST:

- Create and manage parent records
- Enforce one parent record per user per school
- Manage parent–student links
- Enforce relationship metadata
- Prevent unsafe deletions

### The Parents Module MUST NOT:

- Allow parents to unlink themselves
- Allow cross-school relationships
- Implement authorization logic in controllers

---

## 4. Parent Ownership & Access Rules

### 4.1 Access Matrix

| Actor           | Allowed Actions                        |
| --------------- | -------------------------------------- |
| Superadmin      | Full access                            |
| Admin / Manager | Full CRUD                              |
| Parent          | Read self + linked students            |
| Teacher         | Read parents via student/class context |
| Student         | ❌ No access                           |

> ⚠️ Teacher access is contextual and enforced in other modules.

---

### 4.2 Parent Restrictions

- Parent **cannot unlink themselves** from students
- Parent **cannot manage other parents**
- Parent **can view full student statistics** for linked students

---

## 5. Data Model (Conceptual)

### Parent Entity

- id (UUID)
- userId
- schoolId
- relationship (optional)
- isDeleted
- deletedAt
- deletedBy
- createdAt
- updatedAt

### ParentStudents (Join Table)

- id
- parentId (userId)
- studentId
- schoolId
- relationship (Father, Mother, Guardian)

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

- Compare role or persona strings manually
- Enforce school ownership logic

---

## 7. Parents API Specification

### 7.1 Create Parent

**Endpoint**

```
POST /parents
```

**Access**

- Admin, Superadmin

**Rules**

- User must exist
- User must have Parent persona
- Parent must not already exist for the same school

---

### 7.2 List Parents

**Endpoint**

```
GET /parents
```

**Access**

- Admin, Superadmin

**Filters**

- schoolId
- studentId
- relationship
- search

---

### 7.3 Get Parent by ID

**Endpoint**

```
GET /parents/{id}
```

**Access**

- Admin, Superadmin
- Parent (self only)

---

### 7.4 Update Parent

**Endpoint**

```
PATCH /parents/{id}
```

**Access**

- Admin, Superadmin

---

### 7.5 Soft Delete Parent

**Endpoint**

```
DELETE /parents/{id}
```

**Rules**

- Parent cannot be deleted if linked to students

---

### 7.6 Restore Parent

**Endpoint**

```
PATCH /parents/{id}/restore
```

---

### 7.7 Link Parent to Student

**Endpoint**

```
POST /parents/link-student
```

**Access**

- Admin, Superadmin

**Rules**

- Parent and student must belong to same school
- Duplicate links are forbidden

---

### 7.8 Unlink Parent from Student

**Endpoint**

```
DELETE /parents/unlink-student/{parentId}/{studentId}
```

**Access**

- Admin, Superadmin

**Rules**

- Parent cannot unlink themselves

---

### 7.9 Get Students for Parent

**Endpoint**

```
GET /parents/{parentId}/students
```

**Access**

- Admin, Superadmin
- Parent (self only)

---

### 7.10 Get Parents for Student

**Endpoint**

```
GET /parents/student/{studentId}/parents
```

**Access**

- Admin, Superadmin

---

## 8. Integration with Students Module

- Parent can access **full student statistics**
- Parent access is limited to linked students only

---

## 9. Error Handling

| Case                      | Error           |
| ------------------------- | --------------- |
| Parent not found          | 404 Not Found   |
| Cross-school link attempt | 400 Bad Request |
| Duplicate link            | 409 Conflict    |
| Unsafe delete             | 400 Bad Request |

---

## 10. Migration & Refactor Notes (IMPORTANT)

### Required Refactors

- Replace role-based Parent checks with Persona-based checks
- Remove `@RequireSchoolAccess()`
- Enforce ownership rules inside service

---

## 11. Final Notes for Claude Code

- Treat Parent as Persona
- Enforce strict school isolation
- Parents must never manage their own links
- Keep module independent and clean

---

**This document is the single source of truth for the Parents module.**
