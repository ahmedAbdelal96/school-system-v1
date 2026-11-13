# Permissions Module – Full Technical Documentation

## 1. Purpose of the Permissions Module

The **Permissions module** defines the **fine‑grained authorization layer** of the system.

While **Roles** answer the question _“who is allowed in general?”_, **Permissions** answer:

> **“What exact actions is this user allowed to perform?”**

Permissions are consumed by:

- Auth Module (JWT payload)
- PermissionGuard
- User-specific permission overrides

---

## 2. Core Architectural Principles

### 2.1 Permissions ≠ Roles ≠ Personas

| Concept    | Responsibility             | Example         |
| ---------- | -------------------------- | --------------- |
| Role       | High‑level authorization   | Admin, Manager  |
| Permission | Action‑level authorization | CREATE_STUDENTS |
| Persona    | Business context           | Teacher, Parent |

> ❗ Permissions must NEVER represent business roles or personas.

---

### 2.2 Permission Resolution Strategy

Permissions are resolved **once** during authentication:

```
User → Roles → Permissions
     → UserPermission overrides
     → JWT payload
```

After login:

- Guards read permissions from JWT
- No database access is allowed inside guards

---

## 3. Responsibilities

### The Permissions Module MUST:

- Create permissions
- Update permissions
- Delete permissions
- Enforce unique permission names
- Provide searchable permission lists

### The Permissions Module MUST NOT:

- Assign permissions to users
- Assign permissions to roles
- Implement authorization logic

Permission assignment belongs to:

- Users module (userPermissions table)

---

## 4. Data Model (Conceptual)

### Permission Entity Fields

- id (UUID)
- name (string – unique, UPPER_SNAKE_CASE)
- nameAr (string)
- description (string)
- createdAt
- updatedAt

---

## 5. Naming Convention (VERY IMPORTANT)

All permissions MUST follow this format:

```
{ACTION}_{RESOURCE}
```

### Examples

- CREATE_STUDENTS
- UPDATE_SCHOOL
- VIEW_GRADES
- MANAGE_USERS

This ensures:

- Consistency
- Easy grouping
- Predictable authorization checks

---

## 6. Access Model

| Operation         | Allowed Roles                |
| ----------------- | ---------------------------- |
| Create Permission | Superadmin, ITSupport, Admin |
| View Permissions  | Superadmin, ITSupport, Admin |
| Update Permission | Superadmin, ITSupport, Admin |
| Delete Permission | Superadmin, ITSupport, Admin |

Authorization must be enforced using:

```ts
@Auth({ roles: [...] })
```

---

## 7. Controller Design Rules

### 7.1 Authorization

Controllers must use ONLY:

```ts
@Auth({ roles: [...] })
```

❌ Do NOT use:

- `@Roles()`
- `@PermissionsGuard()` directly
- `@RequirePermissions()`

---

### 7.2 Controller Responsibilities

Controllers should:

- Validate DTOs
- Delegate logic to service

Controllers must NOT:

- Contain authorization checks
- Contain permission logic

---

## 8. Permissions API Specification

### 8.1 Create Permission

**Endpoint**

```
POST /permissions
```

**Rules**

- Permission name must be unique
- Permission name must follow naming convention

---

### 8.2 List Permissions

**Endpoint**

```
GET /permissions
```

**Filters**

- search (name, Arabic name, description)
- permissionName
- pagination
- sorting

---

### 8.3 Get Permission by ID

**Endpoint**

```
GET /permissions/{id}
```

---

### 8.4 Update Permission

**Endpoint**

```
PATCH /permissions/{id}
```

**Rules**

- Cannot rename to an existing permission

---

### 8.5 Delete Permission

**Endpoint**

```
DELETE /permissions/{id}
```

**Behavior**

- Permanent delete (no soft delete)

> ⚠️ Permissions are system‑level definitions and are safe to delete only if not used.

---

## 9. Service Layer Rules

- All validation lives in `PermissionsService`
- UUID validation is mandatory
- Prisma queries must be centralized in service

---

## 10. Error Handling

| Case                 | Error           |
| -------------------- | --------------- |
| Invalid UUID         | 400 Bad Request |
| Permission not found | 404 Not Found   |
| Duplicate name       | 409 Conflict    |

---

## 11. Logging & Auditing

- All create/update/delete actions must be logged
- Errors must include context and stack trace

---

## 12. Migration & Refactor Notes (IMPORTANT)

### Remove Deprecated Guards & Decorators

❌ Remove:

- `@Roles()`
- `PermissionsGuard` usage in controller
- `@RequirePermissions()`

### Replace With

```ts
@Auth({ roles: ['Superadmin', 'ITSupport', 'Admin'] })
```

Permission checks must happen automatically through `PermissionGuard` inside `@Auth()`.

---

## 13. Example Correct Controller Usage

```ts
@Post()
@Auth({ roles: ['Superadmin', 'ITSupport', 'Admin'] })
createPermission(...) {}
```

---

## 14. Integration With Auth Module

During login:

- Permissions are resolved from userPermissions
- Flattened permissions array is embedded into JWT

At runtime:

- PermissionGuard reads permissions from JWT only

---

## 15. Final Notes for Claude Code

- Follow this document strictly
- Do not add permission logic to guards
- Do not access database inside guards
- Do not couple permissions to personas

---

**This document is the single source of truth for the Permissions module.**
