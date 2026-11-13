# Schools Module – Full Technical Documentation

## 1. Purpose of the Schools Module

The **Schools module** is the foundational business module of the system.
It represents the **organizational boundary** for almost all data in the platform.

Every entity (users, students, teachers, classes, payments, etc.) is **scoped to a school**, except company-level users (Superadmin / ITSupport).

This module is responsible for:

- Creating and managing schools
- School lifecycle (active, inactive, deleted)
- School-level isolation rules
- School statistics
- School branding (logo)

---

## 2. Architectural Principles

### 2.1 School as a Boundary (Very Important)

- A **School** is a top-level aggregate
- All business data must reference `schoolId`
- School isolation is enforced by:
  - JWT payload (`schoolId`)
  - Guards (Auth + Role)
  - Service-level filtering

> **Guards must NOT read route params or body to check school access.**

---

### 2.2 Access Model

| Role       | Scope                       |
| ---------- | --------------------------- |
| Superadmin | All schools (company-level) |
| ITSupport  | All schools (company-level) |
| Admin      | Own school only             |
| Manager    | Own school only             |

School access rules are enforced by:

- `@Auth({ roles: [...] })`
- Service-level validation

---

## 3. Responsibilities

### The Schools Module MUST:

- Manage school lifecycle
- Enforce uniqueness of school names
- Support soft deletion
- Provide school statistics
- Handle school logo upload

### The Schools Module MUST NOT:

- Authenticate users
- Implement authorization logic inside controllers
- Read JWT payload directly

---

## 4. Data Model (Conceptual)

### School Entity Core Fields

- id (UUID)
- name
- nameAr
- type (Public, Private, International)
- status (Active, Inactive)
- logo (URL)
- currency
- isDeleted
- deletedAt
- deletedBy
- createdAt
- updatedAt

---

## 5. Controller Design Rules

### 5.1 Authorization

Controllers must use **ONLY** the unified decorator:

```ts
@Auth({ roles: [...] })
```

❌ Do NOT use:

- `@Roles()`
- `@RequireSchoolAccess()`

---

### 5.2 Controller Responsibilities

Controllers should:

- Validate request shape
- Delegate business logic to service

Controllers must NOT:

- Check school ownership
- Compare role strings
- Contain authorization conditions

---

## 6. Schools API Specification

### 6.1 Create School

**Endpoint**

```
POST /schools
```

**Access**

- Superadmin only

**Rules**

- School name must be unique
- Status defaults to Active

---

### 6.2 Create School with Logo

**Endpoint**

```
POST /schools/with-logo
```

**Access**

- Superadmin only

**Behavior**

1. Create school
2. Upload logo
3. Update school record

---

### 6.3 List Schools

**Endpoint**

```
GET /schools
```

**Access**

- Superadmin
- Admin
- Manager

**Filters**

- search
- status
- type
- pagination

---

### 6.4 Get School by ID

**Endpoint**

```
GET /schools/{id}
```

**Access**

- Superadmin
- Admin
- Manager

---

### 6.5 Update School

**Endpoint**

```
PATCH /schools/{id}
```

**Access**

- Superadmin only

---

### 6.6 Update School Logo

**Endpoint**

```
PATCH /schools/{id}/logo
```

**Access**

- Superadmin
- Admin

**Rules**

- Old logo is deleted after successful update

---

### 6.7 Soft Delete School

**Endpoint**

```
DELETE /schools/{id}
```

**Access**

- Superadmin only

**Behavior**

- Sets isDeleted = true
- Does NOT remove data

---

### 6.8 Restore School

**Endpoint**

```
PATCH /schools/{id}/restore
```

**Access**

- Superadmin only

---

### 6.9 School Statistics

**Endpoint**

```
GET /schools/{id}/stats
```

**Access**

- Superadmin
- Admin
- Manager

**Returns**

- Total students
- Total teachers
- Total classes
- Total users

---

## 7. Service Layer Rules

- All business logic lives in `SchoolsService`
- Controllers must not replicate logic
- Prisma queries must always filter by `isDeleted = false`

---

## 8. Error Handling

| Case             | Error           |
| ---------------- | --------------- |
| School not found | 404 Not Found   |
| Duplicate name   | 409 Conflict    |
| Invalid data     | 400 Bad Request |

---

## 9. Logging & Auditing

- All create/update/delete operations must be logged
- Soft delete operations must record:
  - deletedAt
  - deletedBy

---

## 10. Migration Notes (IMPORTANT FOR IMPLEMENTATION)

When implementing this module:

### Remove Deprecated Authorization

❌ Remove:

- `@Roles()`
- `@RequireSchoolAccess()`

### Replace With

```ts
@Auth({ roles: ['Superadmin', 'Admin'] })
```

---

## 11. Example Correct Controller Usage

```ts
@Patch(':id/logo')
@Auth({ roles: ['Superadmin', 'Admin'] })
async updateLogo(...) {
  // Controller logic only
}
```

---

## 12. Final Notes for Claude Code

- Follow this document strictly
- Do not add authorization logic to controllers
- Do not introduce new decorators
- School isolation must be handled by service logic and JWT scope

---

**This document is the single source of truth for the Schools module.**
