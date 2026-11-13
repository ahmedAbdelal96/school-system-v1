# Auth Module – Technical Documentation (To‑Be Architecture)

## 1. Purpose of the Auth Module

The **Auth module** is responsible for **authentication, session management, and request authorization context**.

It verifies **who the user is**, issues **JWT tokens**, manages **sessions**, and enforces **security rules**.

> ❗ The Auth module does **NOT** manage user profiles, personas creation, or business logic.
> Those responsibilities belong to the **Users module**.

---

## 2. Core Architectural Decisions

### 2.1 User–School Relationship

- A user belongs to **exactly one school**
- `schoolId` is embedded in JWT
- Superadmin / ITSupport users are **company‑level** and have `schoolId = null`

---

### 2.2 Identity vs Authorization vs Context

| Concept       | Responsibility                  | Owned By                   |
| ------------- | ------------------------------- | -------------------------- |
| Identity      | Email, password, status         | Users module               |
| Authorization | Roles & permissions             | Auth module                |
| Context       | Persona (Teacher, Parent, etc.) | Auth module (runtime only) |

---

## 3. Auth Module Responsibilities

### The Auth module MUST:

- Authenticate users (login)
- Validate credentials
- Issue JWT access & refresh tokens
- Manage refresh tokens and sessions
- Enforce rate limiting & account locking
- Maintain active persona context
- Apply authorization guards (Role + Persona)

### The Auth module MUST NOT:

- Create or delete users
- Create personas
- Modify user profile data
- Implement business rules

---

## 4. Auth User Snapshot (Contract)

Auth depends on a **read‑only snapshot** from the Users module.

```ts
AuthUserSnapshot {
  userId: string
  schoolId: string | null
  roles: RoleType[]
  personas: PersonaType[]
  activePersona: PersonaType
  permissions: string[]
  status: UserStatus
  tokenVersion: number
}
```

> Auth never queries persona tables directly.

---

## 5. JWT Token Design

### 5.1 Access Token Payload

```json
{
  "sub": "userId",
  "schoolId": "schoolId | null",
  "roles": ["Admin", "Manager"],
  "personas": ["Teacher", "Parent"],
  "activePersona": "Teacher",
  "tokenVersion": 3
}
```

### 5.2 Refresh Token

- Stored in database
- Bound to user
- Long‑lived (e.g. 7 days)
- Not rotated

---

## 6. Authentication Flows

### 6.1 Login Flow

**Endpoint**

```
POST /auth/login
```

**Flow**

1. Validate IP rate limits
2. Validate credentials
3. Fetch AuthUserSnapshot from Users module
4. Verify user status
5. Determine active persona
6. Generate access & refresh tokens
7. Save refresh token
8. Log audit event

---

### 6.2 Refresh Token Flow

**Endpoint**

```
POST /auth/refresh
```

**Rules**

- Refresh token must exist in DB
- Token must not be expired
- tokenVersion must match
- User must be active

Returns a **new access token only**.

---

### 6.3 Logout Flow

**Endpoint**

```
POST /auth/logout
```

- Can revoke one session or all sessions
- Increments tokenVersion
- Deletes refresh tokens

---

## 7. Persona Context Management

### 7.1 Active Persona Selection (Login)

Rules:

- If user has one persona → auto select
- If multiple personas → primary persona is selected

---

### 7.2 Switch Active Persona

**Endpoint**

```
POST /auth/switch-persona
```

**Rules**

- Persona must belong to user
- Same school only
- Issues new access token

---

## 8. Authorization Guards

### 8.1 Role Guard

Validates user roles:

```ts
@Auth({ roles: ['Admin', 'Manager'] })
```

---

### 8.2 Persona Guard

Validates business context:

```ts
@Auth({ personas: ['Teacher'] })
```

---

### 8.3 Combined Guard

```ts
@Auth({ roles: ['Admin'], personas: ['Teacher'] })
```

Meaning:

- User must be Admin
- User must be acting as Teacher

---

## 9. Rate Limiting & Security

### Login Protection

- IP‑based rate limiting
- Account lock after max failed attempts
- Audit logs for failures

### Session Security

- Max active sessions per user
- Oldest session removed when limit exceeded
- Manual session termination supported

---

## 10. Auth APIs Summary

| Endpoint                  | Description          |
| ------------------------- | -------------------- |
| POST /auth/login          | Login                |
| POST /auth/refresh        | Refresh access token |
| POST /auth/logout         | Logout               |
| POST /auth/revoke-all     | Revoke all sessions  |
| POST /auth/switch-persona | Switch persona       |
| GET /auth/me              | Current auth context |
| GET /auth/sessions        | Active sessions      |
| DELETE /auth/sessions/:id | Terminate session    |

---

## 11. Integration With Users Module

Auth consumes Users module via:

- `validateCredentials(email, password)`
- `getAuthSnapshot(userId)`
- `incrementFailedAttempts(userId)`
- `lockUser(userId)`

Auth never mutates user business data.

---

## 12. Best Practices Enforced

- Stateless access tokens
- Database‑backed refresh tokens
- Clear module boundaries
- School isolation
- Persona‑aware authorization
- Full audit logging

---

## 13. Final Notes

This document defines the **final target architecture** of the Auth module.

It must be implemented **exactly as specified** to ensure:

- Security
- Scalability
- Clean Architecture compliance

---

**This document is the authoritative reference for implementing the Auth module.**
