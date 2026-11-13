# Subject Materials Module – Full Technical Documentation

## 1. Purpose of the Subject Materials Module

The **Subject Materials module** manages all **educational content uploaded by teachers** for a subject.

Examples of materials:

- PDFs (notes, worksheets)
- Videos (recorded lessons)
- Images
- External links
- Presentations

> SubjectMaterial ≠ Subject
> SubjectMaterial ≠ Class

A Subject Material is **content**, not curriculum structure.

---

## 2. Core Business Decisions (LOCKED)

The following decisions are FINAL and must not be changed.

---

### 2.1 School Scoped

- Every Subject Material belongs to **exactly one school**
- No cross-school visibility

---

### 2.2 Ownership Model

- Every Subject Material is **owned by one Teacher**
- Ownership is immutable after creation

Roles:

- **Teacher**: create / update / delete own materials
- **Admin / Manager**: view + moderate (delete if needed)
- **Student / Parent**: read-only access

---

### 2.3 Subject-Level Association

- Subject Materials are attached to a **Subject**, not directly to a Class

Why?

- Keeps the module reusable
- Avoids duplication across classes
- Class-level filtering happens via subject assignments

---

### 2.4 Lifecycle & Visibility

Each Subject Material has a lifecycle:

```
Draft → Published → Archived
```

Rules:

- Draft: visible only to the owning teacher
- Published: visible to students & parents
- Archived: hidden but preserved for history

---

### 2.5 File Storage Strategy

- Subject Materials **DO NOT store files directly**
- All files are managed via the **Uploads Module**

SubjectMaterial references:

- `uploadId` (internal file)
- OR `externalUrl` (YouTube, Drive, etc.)

---

## 3. Responsibilities

### The Subject Materials Module MUST:

- Create subject materials
- Update material metadata
- Publish / archive materials
- Enforce ownership rules
- Integrate with Uploads module

### The Subject Materials Module MUST NOT:

- Manage file storage directly
- Handle authentication or authorization
- Assign materials to classes

---

## 4. Data Model (Conceptual)

### SubjectMaterial Entity

- id (UUID)
- schoolId
- subjectId
- teacherId

- title
- description
- materialType (PDF | Video | Image | Link | Document)

- uploadId? (nullable)
- externalUrl? (nullable)

- status (Draft | Published | Archived)

- createdAt
- updatedAt
- deletedAt

---

## 5. Authorization Model

Authorization is handled **outside** the module using Guards.

Expected Guards:

- RoleGuard
- PersonaGuard (Teacher / Student / Parent)

The module itself:

- Does NOT check roles
- Does NOT read JWT directly

---

## 6. School Isolation Rules

- `schoolId` is always derived from JWT context
- Superadmin is the only role allowed to override scope

---

## 7. API Specification

### 7.1 Create Subject Material

**Endpoint**

```
POST /subject-materials
```

Rules:

- Teacher-only operation
- Subject must belong to same school
- uploadId XOR externalUrl required

---

### 7.2 List Subject Materials

**Endpoint**

```
GET /subject-materials
```

Filters:

- subjectId
- status

Visibility filtering happens via Guards.

---

### 7.3 Get Subject Material by ID

**Endpoint**

```
GET /subject-materials/{id}
```

---

### 7.4 Update Subject Material

**Endpoint**

```
PATCH /subject-materials/{id}
```

Rules:

- Only owner teacher can update
- Admin may moderate

---

### 7.5 Publish Subject Material

**Endpoint**

```
PATCH /subject-materials/{id}/publish
```

---

### 7.6 Archive Subject Material

**Endpoint**

```
PATCH /subject-materials/{id}/archive
```

---

### 7.7 Delete Subject Material (Soft Delete)

**Endpoint**

```
DELETE /subject-materials/{id}
```

---

## 8. Service Layer Rules

- Ownership validation happens in service
- Upload existence validated via Uploads module
- Transactions used for create + file link

---

## 9. Error Handling

| Scenario               | Error           |
| ---------------------- | --------------- |
| Subject not found      | 404 Not Found   |
| Upload not found       | 404 Not Found   |
| Unauthorized update    | 403 Forbidden   |
| Invalid material state | 400 Bad Request |

---

## 10. Integration with Other Modules

Subject Materials are consumed by:

- Students (read-only)
- Parents (read-only)
- Exams (reference)
- Homework (reference)

Other modules:

- Must not modify Subject Materials

---

## 11. Migration & Refactor Notes

From legacy implementations:

- Remove class-level material binding
- Remove direct file handling

---

## 12. Final Notes for Claude Code

- Follow this document strictly
- Keep lifecycle explicit
- Prepare for future versioning support

---

**This document is the single source of truth for the Subject Materials module.**
