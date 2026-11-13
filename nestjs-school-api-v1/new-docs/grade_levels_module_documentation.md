# Grade Levels Module – Full Technical Documentation

## 1. Purpose of the Grade Levels Module

The **Grade Levels module** defines the **academic progression structure** inside a school.

A Grade Level represents a **formal academic level** such as:

- KG1, KG2
- Grade 1 → Grade 12

It is a **structural entity**, not a temporal one.

> GradeLevel ≠ Class
>
> - GradeLevel = Academic level
> - Class = Group of students inside a GradeLevel

---

## 2. Core Business Decisions (LOCKED)

The following rules are FINAL and must not be changed:

### 2.1 School Scoped

- Grade Levels are **scoped to exactly one school**
- No cross-school grade levels

---

### 2.2 Lifecycle

Grade Levels follow a soft lifecycle:

```
Active → Archived (soft deleted)
```

- ❌ Hard delete is forbidden
- ✔️ Soft delete only
- ✔️ Restore is allowed

---

### 2.3 Stability Across Academic Years

- Grade Levels are **NOT tied directly to Academic Years**
- They are reused across years
- AcademicYear determines which grades are currently active in practice

---

### 2.4 Ordering Is Mandatory

- Each Grade Level has a `displayOrder`
- Order defines academic progression
- Order must always be normalized (1…N)

---

### 2.5 Uniqueness Rules

Within the same school:

- `code` must be unique
- `name` must be unique

---

## 3. Responsibilities

### The Grade Levels Module MUST:

- Create grade levels
- Update grade level metadata
- Soft delete & restore grade levels
- Maintain correct ordering
- Enforce uniqueness per school

### The Grade Levels Module MUST NOT:

- Manage students
- Manage classes
- Implement promotion logic
- Implement authorization logic

---

## 4. Data Model (Conceptual)

### GradeLevel Entity

- id (UUID)
- schoolId
- name
- nameAr
- code
- stage (Primary, Secondary, etc.)
- description
- displayOrder
- isDeleted
- deletedAt
- deletedBy
- createdAt
- updatedAt

---

## 5. Authorization Model

Authorization is handled **outside** the module via guards.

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
- Only Superadmin may explicitly specify a `schoolId`
- All queries must be scoped by schoolId in the service layer

---

## 7. API Specification

### 7.1 Create Grade Level

**Endpoint**

```
POST /grade-levels
```

**Behavior**

- Assigns next `displayOrder`
- Enforces uniqueness

---

### 7.2 List Grade Levels

**Endpoint**

```
GET /grade-levels
```

**Query Parameters**

- search
- includeDeleted

---

### 7.3 Get Grade Level by ID

**Endpoint**

```
GET /grade-levels/{id}
```

---

### 7.4 Update Grade Level

**Endpoint**

```
PATCH /grade-levels/{id}
```

**Rules**

- Code and name uniqueness enforced

---

### 7.5 Soft Delete Grade Level

**Endpoint**

```
DELETE /grade-levels/{id}
```

**Rules**

- Marks grade level as deleted
- Normalizes display order

---

### 7.6 Restore Grade Level

**Endpoint**

```
PATCH /grade-levels/{id}/restore
```

**Behavior**

- Restored grade level is appended to the end

---

### 7.7 Reorder Grade Levels

**Endpoint**

```
PATCH /grade-levels/reorder
```

**Rules**

- Only non-deleted grade levels allowed
- Order must be normalized after update

---

## 8. Service Layer Rules

- All validations live in the service
- Controllers only delegate
- Transactions must be used for reorder & normalization

---

## 9. Error Handling

| Scenario                | Error           |
| ----------------------- | --------------- |
| Duplicate code/name     | 409 Conflict    |
| Grade level not found   | 404 Not Found   |
| Invalid reorder payload | 400 Bad Request |

---

## 10. Integration with Other Modules

Grade Levels are referenced by:

- Students (enrollment)
- Classes (grouping)
- Promotions (grade progression)

Other modules:

- Must reference GradeLevels by ID
- Must not delete GradeLevels

---

## 11. Migration & Refactor Notes

From legacy implementations:

- Remove controller-level authorization
- Remove `requireSchoolAccess`
- Ensure school scoping in services

---

## 12. Final Notes for Claude Code

- Follow this document strictly
- Keep module independent
- Preserve ordering integrity

---

**This document is the single source of truth for the Grade Levels module.**
