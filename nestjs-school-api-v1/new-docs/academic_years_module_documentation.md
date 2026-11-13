# Academic Years Module – Full Technical Documentation

## 1. Purpose of the Academic Years Module

The **Academic Years module** defines and manages the **school academic timeline**.

An Academic Year represents the **official school year** (e.g. 2023–2024) and acts as a **time boundary** for:

- Students enrollment
- Classes
- Attendance
- Exams & Grades
- Promotions

> ❗ AcademicYear is a **core structural entity** and must be handled with strict rules.

---

## 2. Core Business Decisions (LOCKED)

The following decisions are final and MUST NOT be changed:

### 2.1 One Active Academic Year per School

- Each school can have **multiple academic years**
- **Only ONE academic year can be Active at any time per school**

Example:

| Year      | Status   |
| --------- | -------- |
| 2022–2023 | Archived |
| 2023–2024 | Active   |
| 2024–2025 | Planned  |

---

### 2.2 Status-Based Lifecycle

Academic Years follow this lifecycle:

```
Planned → Active → Archived
```

- **Planned**: Future year
- **Active**: Current school year
- **Archived**: Past year (read-only)

---

### 2.3 Date Editing Rules

- **startDate and endDate CAN be edited even when the year is Active**
- Editing dates must NOT:
  - Create overlap with other academic years

---

### 2.4 Deletion Rules

- ❌ Academic Years can NEVER be deleted
- ❌ Hard delete is forbidden
- ❌ Soft delete is forbidden

Instead:

- Use **Archived** status

This preserves historical integrity for:

- Attendance
- Grades
- Exams
- Reports

---

## 3. Responsibilities

### The Academic Years Module MUST:

- Create academic years
- Enforce non-overlapping date ranges per school
- Enforce single Active year per school
- Allow date updates with validation
- Archive academic years safely
- Expose the current academic year

### The Academic Years Module MUST NOT:

- Delete academic years
- Manage students or classes
- Contain authorization logic

---

## 4. Data Model (Conceptual)

### AcademicYear Entity

- id (UUID)
- schoolId
- name
- nameAr
- startDate
- endDate
- status: Planned | Active | Archived
- createdAt
- updatedAt

---

## 5. School Isolation Rules

- Academic Years are always scoped to ONE school
- schoolId must be derived from:
  - JWT (Admin / Manager)
  - DTO only for Superadmin / ITSupport

---

## 6. Controller Design Rules

### 6.1 Authorization

Controllers must use ONLY:

```ts
@Auth({ roles: ['Admin', 'Superadmin', 'ITSupport'] })
```

❌ Do NOT use:

- `requireSchoolAccess`
- `@Roles()`

---

### 6.2 Controller Responsibilities

Controllers should:

- Accept DTOs
- Pass control to service

Controllers must NOT:

- Enforce school access
- Perform business validation

---

## 7. Academic Years API Specification

### 7.1 Create Academic Year

**Endpoint**

```
POST /academic-years
```

**Rules**

- Status defaults to `Planned`
- Date overlap validation required

---

### 7.2 List Academic Years

**Endpoint**

```
GET /academic-years
```

**Filters**

- schoolId
- status
- search

---

### 7.3 Get Academic Year by ID

**Endpoint**

```
GET /academic-years/{id}
```

---

### 7.4 Update Academic Year

**Endpoint**

```
PATCH /academic-years/{id}
```

**Rules**

- Dates can be updated even if Active
- Overlap validation mandatory

---

### 7.5 Activate Academic Year

**Endpoint**

```
POST /academic-years/{id}/activate
```

**Behavior**

- Automatically archives any existing Active year for the same school
- Sets selected year to Active

---

### 7.6 Archive Academic Year

**Endpoint**

```
POST /academic-years/{id}/archive
```

**Rules**

- Archived years are read-only

---

### 7.7 Get Current Academic Year

**Endpoint**

```
GET /academic-years/current
```

Returns the Active academic year for the school.

---

## 8. Service Layer Rules

- All validations must live in the service
- Date overlap checks are mandatory
- Activation and archiving must be transactional
- Queries must always be school-scoped

---

## 9. Error Handling

| Scenario                 | Error           |
| ------------------------ | --------------- |
| Overlapping dates        | 409 Conflict    |
| Academic year not found  | 404 Not Found   |
| Invalid state transition | 400 Bad Request |

---

## 10. Integration with Other Modules

Academic Year is referenced by:

- Students
- Classes
- Attendance
- Exams
- Grades

Other modules must:

- Reference AcademicYear by ID
- Never delete AcademicYear records

---

## 11. Migration & Refactor Notes

Required refactors from legacy code:

- Remove hard delete
- Introduce `status` field
- Remove `requireSchoolAccess`
- Remove service-level authorization checks

---

## 12. Final Notes for Claude Code

- Follow this document strictly
- Enforce single Active year per school
- Preserve historical data at all costs

---

**This document is the single source of truth for the Academic Years module.**
