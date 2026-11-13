# Users Module – Full Technical Documentation

## 1. Purpose of the Users Module

The **Users module** is responsible for managing **user identities** inside the system. It represents **who the person is**, not what they do academically or operationally.

This module is intentionally **NOT** responsible for authentication (login, JWT, refresh tokens). Authentication belongs to the **Auth module**.

The Users module handles:

- User identity (email, password hash, status)
- User profile (name, phone, avatar)
- User-to-school association
- User roles (authorization)
- User personas (business contexts)
- Password changes and security-related identity actions

---

## 2. Core Architectural Principles

### 2.1 Identity vs Persona vs Role

This system strictly separates three concepts:

### User (Identity)

- Represents a real human
- Owns login credentials
- Exists once per school

### Persona (Business Context)

- Represents _how_ the user interacts with the system
- A user can have **multiple personas**
- Examples: Teacher, Parent, Student, Staff, BusDriver

### Role (Authorization)

- Controls permissions and access
- Does NOT define business data
- Examples: Admin, ITSupport, Manager

> **Important Rule:**
>
> - Roles control _what the user can access_
> - Personas control _what the user represents in the business_

---

## 3. High-Level Domain Model

```
User (Identity)
 ├── Roles (Authorization)
 ├── School
 ├── UserPersonas (1..N)
 │    ├── TeacherPersona → Teachers table
 │    ├── ParentPersona  → Parents table
 │    ├── StudentPersona → Students table
 │    └── StaffPersona   → Staff table
 └── Profile (Avatar, Phone, Name)
```

---

## 4. Database Design (Conceptual)

### 4.1 Users Table

The Users table stores **identity-level data only**.

Key fields:

- id
- email (unique)
- passwordHash
- status (Active, Inactive, Suspended)
- schoolId
- roleId
- createdAt / updatedAt

### 4.2 UserPersonas Table (Critical)

This table enables **multi-persona support**.

```prisma
model UserPersonas {
  id        String   @id @default(uuid())
  userId    String
  schoolId  String
  type      PersonaType
  isPrimary Boolean  @default(false)
  createdAt DateTime @default(now())

  user   Users   @relation(fields: [userId], references: [id])
  school Schools @relation(fields: [schoolId], references: [id])

  @@unique([userId, type, schoolId])
}
```

### PersonaType Enum

```ts
enum PersonaType {
  Teacher
  Parent
  Student
  Staff
  BusDriver
  Librarian
  Nurse
  Accountant
}
```

### 4.3 Persona Projection Tables

Each persona has its own table:

- Teachers
- Students
- Parents
- Staff

Each table must reference:

- userId
- personaId (FK → UserPersonas.id)

---

## 5. Module Responsibilities

### The Users Module MUST:

- Create and manage user identities
- Assign and remove personas
- Assign roles and permissions
- Manage profile and avatar
- Enforce school isolation
- Perform all operations transactionally

### The Users Module MUST NOT:

- Authenticate users (login)
- Generate JWTs
- Validate refresh tokens
- Implement guards

---

## 6. API Design Overview

All endpoints are **school-scoped**, except Superadmin operations.

Base route:

```
/users
```

---

## 7. User Stories & APIs

### 7.1 Create User (Identity)

**Endpoint**

```
POST /users
```

**Purpose**
Create a new user identity.

**Rules**

- Email must be unique
- Password must be hashed
- User is linked to a school
- User status defaults to Active

---

### 7.2 Create User With Personas

**Endpoint**

```
POST /users
```

**Request Example**

```json
{
  "fullName": "Ahmed Ali",
  "email": "ahmed@school.com",
  "password": "Secure123",
  "schoolId": "uuid",
  "personas": [
    {
      "type": "Teacher",
      "data": {
        "specialization": "Math"
      }
    },
    {
      "type": "Parent",
      "data": {
        "relationship": "Father"
      }
    }
  ]
}
```

**Behavior**

- Creates user
- Creates UserPersona records
- Creates related persona tables
- Entire operation is transactional

---

### 7.3 Assign Persona to Existing User

**Endpoint**

```
POST /users/{id}/personas
```

**Rules**

- Persona must not already exist
- Related business record is created
- User must belong to same school

---

### 7.4 Remove Persona

**Endpoint**

```
DELETE /users/{id}/personas/{personaType}
```

**Rules**

- Persona data is soft-deleted
- User must retain at least one persona
- Active persona cannot be removed

---

### 7.5 Switch Active Persona

**Endpoint**

```
POST /users/me/active-persona
```

**Purpose**
Change the current working context.

**Rules**

- Persona must belong to user
- JWT is refreshed

---

### 7.6 Get My Profile

**Endpoint**

```
GET /users/me/profile
```

Returns user identity + personas + role.

---

### 7.7 Update Avatar (Self)

**Endpoint**

```
PATCH /users/me/avatar
```

**Rules**

- Old avatar is deleted
- File validation enforced

---

### 7.8 Update User (Admin)

**Endpoint**

```
PATCH /users/{id}
```

**Rules**

- Email uniqueness enforced
- School isolation enforced
- Audit log created

---

### 7.9 Deactivate User

**Endpoint**

```
DELETE /users/{id}
```

**Rules**

- Soft delete only
- Sessions invalidated

---

### 7.10 Assign Role

**Endpoint**

```
POST /users/{id}/roles
```

**Rules**

- Role exists
- Authorization only

---

### 7.11 Assign Permissions

**Endpoint**

```
POST /users/{id}/permissions
```

**Rules**

- Replaces all existing permissions
- Permissions validated

---

### 7.12 Change Password

**Endpoints**

```
PATCH /users/me/password
PATCH /users/{id}/password
```

**Rules**

- Old password validated (self)
- tokenVersion incremented
- All sessions invalidated

---

### 7.13 List Users

**Endpoint**

```
GET /users
```

**Filters**

- search
- role
- persona
- status
- schoolId

---

### 7.14 User Statistics

**Endpoint**

```
GET /users/{id}/stats
```

Returns:

- Active sessions
- Failed login attempts
- Permissions count

---

## 8. Security & Best Practices

- All writes are transactional
- No hard deletes
- School isolation enforced everywhere
- Audit logs for all critical actions
- Password changes invalidate sessions
- Users module does not issue tokens

---

## 9. Integration With Auth Module

The Auth module consumes Users module via:

- findByEmail
- validateUserStatus
- incrementFailedAttempts
- lockUser

JWT payload must include:

```json
{
  "sub": "userId",
  "schoolId": "schoolId",
  "roles": ["Admin"],
  "personas": ["Teacher", "Parent"],
  "activePersona": "Teacher"
}
```

---

## 10. Final Notes for Implementation

- Follow Clean Architecture boundaries
- Users module is an Application/Domain module
- Avoid business logic leakage into Auth
- Always think: Identity first, Persona second

---

**This document is the single source of truth for implementing the Users module.**
