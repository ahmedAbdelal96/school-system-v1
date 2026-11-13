# Auth Guards & Decorators – Full Technical Documentation

## 1. Purpose of This Document

This document defines the **final, authoritative design** of all **Guards** and **Decorators** used in the authentication and authorization layer of the system.

It must be followed **exactly** when implementing or extending the system.

The design is based on:

- Clean Architecture
- Multi-Persona support
- Enterprise-grade security
- Clear separation of concerns

---

## 2. Core Architectural Principles

### 2.1 Identity, Role, Persona Separation

| Concept      | Meaning             | Enforced By        |
| ------------ | ------------------- | ------------------ |
| Identity     | Who the user is     | JWT / Users module |
| Role         | Authorization level | RoleGuard          |
| Persona      | Business context    | PersonaGuard       |
| School Scope | Data isolation      | SchoolScopeGuard   |

> **Rule:** Guards work ONLY on JWT context. They never read request body, params, or database.

---

## 3. AuthUserContext (JWT Contract)

All guards rely on a single contract injected into `request.user` by `JwtStrategy`.

```ts
AuthUserContext {
  sub: string            // userId
  schoolId: string|null  // null = company-level user
  roles: string[]        // authorization roles
  personas: string[]     // all user personas
  activePersona: string  // current persona
  permissions?: string[]
  tokenVersion: number
}
```

This interface represents the **decoded JWT payload**.

---

## 4. Guards Overview

Guards are applied **in layers**, each with a single responsibility.

Execution order:

```
JwtAuthGuard
 → RoleGuard
 → PersonaGuard
 → PermissionGuard
 → SchoolScopeGuard
```

---

## 5. Guards Detailed Documentation

### 5.1 JwtAuthGuard

**Responsibility:**

- Authenticate requests using JWT
- Attach `AuthUserContext` to `request.user`
- Skip authentication for public routes

**Key Rules:**

- No authorization logic
- No business logic

**Decorator Dependency:**

- `@Public()`

---

### 5.2 RoleGuard

**Responsibility:**

- Enforce authorization based on roles

**How it works:**

- Reads required roles from metadata `auth:roles`
- Compares them against `user.roles[]`
- Allows Superadmin and ITSupport to bypass checks

**Example:**

```ts
@Auth({ roles: ['Admin', 'Manager'] })
```

---

### 5.3 PersonaGuard

**Responsibility:**

- Enforce business context (persona)

**How it works:**

- Reads required personas from metadata `auth:personas`
- Checks against `user.activePersona`

**Important Rule:**

- Persona is NOT role
- Persona defines _what the user is acting as_

**Example:**

```ts
@Auth({ personas: ['Teacher'] })
```

---

### 5.4 PermissionGuard

**Responsibility:**

- Enforce fine-grained permissions

**How it works:**

- Reads required permissions from metadata `auth:permissions`
- Compares with `user.permissions[]`

**Notes:**

- Permissions are flattened during login
- Guard never queries database

**Example:**

```ts
@Auth({ permissions: ['CREATE_HOMEWORK'] })
```

---

### 5.5 SchoolScopeGuard

**Responsibility:**

- Enforce school isolation rules

**Rules:**

- If `schoolId === null` → company-level user → allow
- Otherwise, user must have a valid `schoolId`

**Important:**

- Guard does NOT read route params
- Guard does NOT validate resource ownership
- Service layer is responsible for filtering data

---

## 6. Decorators Overview

Decorators define **intent**, guards enforce **rules**.

---

## 7. Decorators Documentation

### 7.1 @Auth() (Unified Decorator)

**Purpose:**

- Define all access requirements in a single place

**Signature:**

```ts
@Auth({
  roles?: string[]
  personas?: string[]
  permissions?: string[]
  schoolScoped?: boolean
})
```

**What it does:**

- Sets metadata for all guards
- Applies guards in correct order

**Example:**

```ts
@Auth({
  roles: ['Admin'],
  personas: ['Teacher'],
  permissions: ['CREATE_HOMEWORK']
})
```

---

### 7.2 @Public()

**Purpose:**

- Mark route as publicly accessible

**Effect:**

- Bypasses JwtAuthGuard

**Example:**

```ts
@Public()
@Post('/login')
```

---

### 7.3 @CurrentUser()

**Purpose:**

- Extract authenticated user context from request

**Usage:**

```ts
@CurrentUser() user: AuthUserContext
@CurrentUser('sub') userId: string
```

---

### 7.4 @CurrentSchool()

**Purpose:**

- Extract schoolId from JWT context

**Usage:**

```ts
@CurrentSchool() schoolId: string
```

---

## 8. Deprecated / Removed Decorators

The following decorators are **removed permanently**:

- `@Roles()`
- `@RequirePermissions()`
- `@RequireSchoolAccess()`

**Reason:**

- They were based on single-role and single-context assumptions
- Replaced entirely by `@Auth()`

---

## 9. Best Practices & Rules

- Guards must be stateless
- Guards must never access the database
- Guards must never read request params or body
- All authorization decisions rely on JWT context
- School isolation logic lives in service layer

---

## 10. Common Usage Patterns

### Admin-only route

```ts
@Auth({ roles: ['Admin'] })
```

### Teacher-only business logic

```ts
@Auth({ personas: ['Teacher'] })
```

### Admin Teacher with permissions

```ts
@Auth({
  roles: ['Admin'],
  personas: ['Teacher'],
  permissions: ['GRADE_STUDENTS']
})
```

---

## 11. Final Notes

This guards & decorators system is:

- Fully compatible with Multi-Persona users
- Scalable
- Explicit
- Easy to reason about

Any change to this layer **must respect this document**.

---

**This document is the final reference for Guards & Decorators implementation.**
