# Admissions Module – Full Technical Documentation

## 1. Purpose of the Admissions Module

The **Admissions module** is an **Application / Orchestration module** responsible for executing the **"Add New Student" use case in a single step**.

It exists to:

- Hide backend complexity from school staff
- Coordinate multiple core modules safely
- Provide a clean, atomic admission experience

> ❗ The Admissions module does **NOT** own business data.
> ❗ It orchestrates existing modules only.

---

## 2. Core Architectural Principles

### 2.1 Admissions = Orchestrator (Facade Pattern)

The module:

- Calls Users, Students, Parents modules
- Does NOT duplicate validation logic
- Does NOT own tables (initially)

It acts as a **Facade** over multiple domain modules.

---

### 2.2 Atomic & Transactional

Student admission is a **single logical operation**.

All steps must run inside **one database transaction**:

- If any step fails → rollback everything

---

### 2.3 Direct Admission Model

Admissions are **direct and immediate**:

- Student is created as **Active**
- Login is enabled immediately
- No approval workflow

---

## 3. Business Decisions (Locked)

| Decision             | Value                       |
| -------------------- | --------------------------- |
| Admission type       | Direct (Active immediately) |
| Student email        | Required                    |
| Student password     | Required                    |
| Parent               | Optional                    |
| Parent reuse         | Allowed                     |
| Cross-school linking | ❌ Forbidden                |

---

## 4. Responsibilities

### The Admissions Module MUST:

- Validate admission payload
- Create Student User
- Create Student record
- Handle optional Parent creation/linking
- Enforce strict school isolation
- Execute all steps transactionally

### The Admissions Module MUST NOT:

- Own Users / Students / Parents data
- Implement CRUD for any entity
- Contain long-term workflow state

---

## 5. Authorization Model

Admissions is an **administrative action**.

```ts
@Auth({ roles: ['Admin', 'Superadmin'] })
```

No Personas are involved in Admissions.

---

## 6. Public API Specification

### 6.1 Add New Student (Single Step)

**Endpoint**

```
POST /admissions/students
```

**Access**

- Admin
- Superadmin

---

### 6.2 Request Payload

#### Case 1: Student Only (No Parent)

```json
{
  "student": {
    "fullName": "Ahmed Hassan",
    "email": "ahmed@student.school.com",
    "password": "Temp@123",
    "gradeLevelId": "grade-uuid",
    "classId": "class-uuid"
  }
}
```

---

#### Case 2: Student + Existing Parent

```json
{
  "student": {
    "fullName": "Ahmed Hassan",
    "email": "ahmed@student.school.com",
    "password": "Temp@123",
    "gradeLevelId": "grade-uuid",
    "classId": "class-uuid"
  },
  "parent": {
    "mode": "existing",
    "parentId": "parent-user-id",
    "relationship": "Father"
  }
}
```

---

#### Case 3: Student + New Parent

```json
{
  "student": {
    "fullName": "Ahmed Hassan",
    "email": "ahmed@student.school.com",
    "password": "Temp@123",
    "gradeLevelId": "grade-uuid",
    "classId": "class-uuid"
  },
  "parent": {
    "mode": "new",
    "fullName": "Hassan Ali",
    "email": "father@email.com",
    "password": "Parent@123",
    "relationship": "Father"
  }
}
```

---

## 7. Backend Orchestration Flow

```
Admission Request
   ↓
Validate Input
   ↓
Create Student User (Persona: Student)
   ↓
Create Student Record
   ↓
Handle Parent (Optional)
   ↓
Link Parent ↔ Student
   ↓
Commit Transaction
```

---

## 8. Detailed Orchestration Steps

### Step 1: Validation

- Validate grade level exists
- Validate class exists
- Ensure emails are unique
- Enforce school isolation from JWT

---

### Step 2: Create Student User

- Persona: Student
- Status: Active
- Credentials required

---

### Step 3: Create Student Record

- Link to user
- Assign grade & class
- Status: Active

---

### Step 4: Parent Handling (Optional)

#### Existing Parent

- Validate parent exists
- Validate same school

#### New Parent

- Create User (Persona: Parent)
- Create Parent record

---

### Step 5: Link Parent to Student

- Relationship required
- Duplicate links forbidden

---

## 9. Error Handling

| Scenario             | Result          |
| -------------------- | --------------- |
| Email already exists | 409 Conflict    |
| Invalid grade/class  | 404 Not Found   |
| Cross-school attempt | 400 Bad Request |
| Any step fails       | Full rollback   |

---

## 10. Response Contract

```json
{
  "success": true,
  "message": "Student admitted successfully",
  "data": {
    "studentId": "student-uuid",
    "userId": "user-uuid",
    "parentId": "parent-user-id"
  }
}
```

---

## 11. Future Extensions (Not Implemented Now)

- Admission drafts
- Pending approvals
- Online admission
- Automatic fee creation
- Email / SMS workflows

The design allows extension without breaking changes.

---

## 12. Final Notes for Claude Code

- Treat this module as **orchestrator only**
- Do not introduce new core tables
- Reuse existing services only
- All logic must be transactional

---

**This document is the single source of truth for the Admissions module.**
