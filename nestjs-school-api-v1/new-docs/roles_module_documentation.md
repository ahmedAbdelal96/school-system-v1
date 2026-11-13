# Roles Module – Full Technical Documentation

## 1. Purpose of the Roles Module

The **Roles module** defines the **authorization layer** of the system.

A **Role** represents _what a user is allowed to do_, NOT who the user is in the business context.

> ❗ Roles are strictly for **authorization**.
> ❗ Roles are NOT Personas.

This module is foundational for:

- Authentication (JWT payload)
- Guards (RoleGuard)
- Permission resolution

---

## 2. Core Architectural Principles

### 2.1 Role ≠ Persona (Critical Rule)

| Concept | Meaning             | Examples                   |
| ------- | ------------------- | -------------------------- |
| Role    | Authorization scope | Superadmin, Admin, Manager |
| Persona | Business context    | Teacher, Parent, Student   |

A user may have:

- One or more **Roles** (authorization)
- One or more **Personas** (business context)

The Roles module must NEVER contain business logic related to Teachers, Students, Parents, etc.

---

### 2.2 System Roles vs Custom Roles

Roles are divided into two categories:

#### System Roles

- Defined by the platform
- Cannot be deleted
- Examples:
  - Superadmin
  - ITSupport

#### Non-System Roles

- Can be managed by authorized users
- Can be soft-deleted
- Examples:
  - Admin
  - Manager

The `isSystem` flag enforces this distinction.

---

## 3. Access Model

| Operation   | Allowed Roles                |
| ----------- | ---------------------------- |
| Create Role | Superadmin, ITSupport        |
| View Roles  | Superadmin, ITSupport, Admin |
| Update Role | Superadmin, ITSupport        |
| Delete Role | Superadmin, ITSupport        |

All authorization is enforced via:

```ts
@Auth({ roles: [...] })
```

---

## 4. Responsibilities

### The Roles Module MUST:

- Create roles
- Update roles
- Soft-delete roles
- Prevent duplicate role names
- Protect system roles from deletion

### The Roles Module MUST NOT:

- Assign roles to users
- Resolve permissions
- Implement guards

---

## 5. Data Model (Conceptual)

### Role Entity Fields

- id (UUID)
- name (enum: RoleType)
- description
- isSystem (boolean)
- isDeleted (boolean)
- createdAt
- updatedAt

---

## 6. Controller Design Rules

### 6.1 Authorization

Controllers must use ONLY:

```ts
@Auth({ roles: [...] })
```

❌ Do NOT use:

- `@Roles()` decorator
- Custom authorization logic inside controllers

---

### 6.2 Controller Responsibilities

Controllers should:

- Validate DTOs
- Delegate logic to service

Controllers must NOT:

- Compare role strings
- Enforce business rules

---

## 7. Roles API Specification

### 7.1 Create Role

**Endpoint**

```
POST /roles
```

**Access**

- Superadmin
- ITSupport

**Rules**

- Role name must be unique
- Role name must exist in `RoleType` enum

---

### 7.2 List Roles

**Endpoint**

```
GET /roles
```

**Access**

- Superadmin
- ITSupport
- Admin

**Filters**

- search
- roleName
- showDeleted
- pagination

**Important Rule**

- Non-Superadmin users must NOT see the Superadmin role

---

### 7.3 Get Role by ID

**Endpoint**

```
GET /roles/{id}
```

**Access**

- Superadmin
- ITSupport
- Admin

---

### 7.4 Update Role

**Endpoint**

```
PATCH /roles/{id}
```

**Access**

- Superadmin
- ITSupport

**Rules**

- Cannot rename to an existing role name
- Cannot modify system role behavior

---

### 7.5 Soft Delete Role

**Endpoint**

```
DELETE /roles/{id}
```

**Access**

- Superadmin
- ITSupport

**Behavior**

- Sets `isDeleted = true`
- Does NOT remove from database

---

## 8. Service Layer Rules

- All logic lives in `RolesService`
- Controllers must not implement filtering logic
- Prisma queries must respect `isDeleted`

---

## 9. Error Handling

| Case                | Error           |
| ------------------- | --------------- |
| Role not found      | 404 Not Found   |
| Duplicate role name | 409 Conflict    |
| Invalid input       | 400 Bad Request |

---

## 10. Logging & Auditing

- All create/update/delete operations must be logged
- Errors must be logged with context

---

## 11. Migration & Refactor Notes (IMPORTANT)

When implementing or refactoring the Roles module:

### Remove Deprecated Decorators

❌ Remove:

- `@Roles()` decorator

### Replace With

```ts
@Auth({ roles: ['Superadmin'] })
```

---

## 12. Example Correct Controller Usage

```ts
@Post()
@Auth({ roles: ['Superadmin', 'ITSupport'] })
createRole(...) {}
```

---

## 13. Final Notes for Claude Code

- Follow this document strictly
- Do not add persona logic
- Do not add permission resolution logic
- Do not introduce new authorization decorators

---

**This document is the single source of truth for the Roles module.**
