# Subjects Module – Full Technical Documentation

## 1. Purpose of the Subjects Module

The **Subjects module** defines the official **academic subjects** offered by a school.

A **Subject** represents a curriculum unit such as:

- Mathematics
- English
- Science
- Physics

> Subject ≠ GradeLevel
> Subject ≠ Class

Subjects are **school-wide definitions** that are later:

- Assigned to classes
- Taught by teachers
- Used in exams, homework, timetables, and materials

---

## 2. Core Business Decisions (LOCKED)

The following decisions are FINAL and must not be changed.

---

### 2.1 School Scoped

- Every Subject belongs to **exactly one school**
- No global or cross-school subjects

---

### 2.2 Subject Is a Definition, Not an Assignment

- Subject defines **what is taught**
- It does NOT define:
  - who teaches it
  - to which class it belongs

Those concerns are handled in **separate modules**:

- Teacher–Subject assignment
- Class–Subject mapping

---

### 2.3 Lifecycle

```
Active → Archived (soft deleted)
```

- ❌ Hard delete is forbidden
- ✔️ Soft delete only
- ✔️ Restore allowed

---

### 2.4 Uniqueness Rules

Within the same school:

- `code` must be unique
- `name` must be unique (case-insensitive)

---

### 2.5 Deletion Constraints

A Subject **CANNOT** be deleted if it is:

- Assigned to any class
- Used in exams
- Used in homework
- Used in timetables

This preserves academic history integrity.

---

## 3. Responsibilities

### The Subjects Module MUST:

- Create subjects
- Update subject metadata
- Soft delete & restore subjects
- Enforce uniqueness per school
- Prevent deletion when subject is in use

### The Subjects Module MUST NOT:

- Assign subjects to classes
- Assign subjects to teachers
- Manage materials
- Contain authorization logic

---

## 4. Data Model (Conceptual)

### Subject Entity

- id (UUID)
- schoolId
- name
- nameAr
- code
- description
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

The Subjects module:

- Does NOT check roles
- Does NOT validate permissions

---

## 6. School Isolation Rules

- `schoolId` is derived from JWT context
- Only Superadmin may explicitly specify `schoolId`
- All service queries must be scoped by schoolId

---

## 7. API Specification

### 7.1 Create Subject

**Endpoint**

```
POST /subjects
```

**Rules**

- Subject code and name must be unique per school

---

### 7.2 List Subjects

**Endpoint**

```
GET /subjects
```

**Query Parameters**

- search
- includeDeleted

---

### 7.3 Get Subject by ID

**Endpoint**

```
GET /subjects/{id}
```

---

### 7.4 Update Subject

**Endpoint**

```
PATCH /subjects/{id}
```

**Rules**

- Uniqueness enforced

---

### 7.5 Soft Delete Subject

**Endpoint**

```
DELETE /subjects/{id}
```

**Rules**

- Forbidden if subject is in use

---

### 7.6 Restore Subject

**Endpoint**

```
POST /subjects/{id}/restore
```

**Rules**

- Code and name conflicts prevented

---

## 8. Service Layer Rules

- All business validation lives in the service
- Controllers only delegate
- Transactions used when checking dependencies

---

## 9. Error Handling

| Scenario               | Error           |
| ---------------------- | --------------- |
| Duplicate subject code | 409 Conflict    |
| Duplicate subject name | 409 Conflict    |
| Subject in use         | 400 Bad Request |
| Subject not found      | 404 Not Found   |

---

## 10. Integration with Other Modules

Subjects are referenced by:

- Classes (via Class–Subject mapping)
- Teachers (via Teacher–Subject assignment)
- Exams
- Homework
- Timetables
- Subject Materials

Other modules:

- Must reference Subjects by ID
- Must not delete Subjects directly

---

## 11. Migration & Refactor Notes

From legacy implementations:

- Remove `requireSchoolAccess`
- Remove access-check APIs
- Derive schoolId from JWT context

---

## 12. Final Notes for Claude Code

- Follow this document strictly
- Keep module independent
- Prepare for Subject Materials & Teacher mappings

---

**This document is the single source of truth for the Subjects module.**
