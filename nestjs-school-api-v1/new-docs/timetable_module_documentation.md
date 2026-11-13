# Timetable Module – Full Technical Documentation

## 1. Purpose of the Timetable Module

The **Timetable module** is the **scheduling engine** of the school management system.

It defines **when and where** a subject is taught:

- for a specific class
- by a specific teacher
- within a specific academic year

> Timetable does NOT define curriculum.
> Timetable does NOT define eligibility.

It only schedules **already-approved relationships**.

---

## 2. Core Architectural Position

The Timetable module sits on top of the academic structure:

```
AcademicYear
  → GradeLevel
    → Class
      → Subject (via Class–Subject)
        → Teacher (via Teacher–Subject)
          → Timetable
```

Timetable depends on:

- AcademicYears
- Classes
- Class–Subject Module
- Teacher–Subject Module

---

## 3. Core Business Decisions (LOCKED)

The following rules are FINAL and must not be changed.

---

### 3.1 School Scoped

- Every timetable entry belongs to exactly **one school**
- No cross-school scheduling

---

### 3.2 Academic Year Scoped

- Every timetable entry belongs to **one AcademicYear**
- Exactly ONE AcademicYear is active per school
- If academicYearId is not provided, the active year is used automatically

---

### 3.3 Scheduling Only (No Assignments)

Timetable:

- Schedules teaching sessions
- DOES NOT assign:
  - Subjects to classes
  - Teachers to subjects

Those assignments MUST already exist.

---

### 3.4 Soft Delete Only

```
Active → Archived (soft deleted)
```

- ❌ Hard delete is forbidden
- ✔️ Soft delete only
- ✔️ Historical data preserved

---

## 4. Responsibilities

### The Timetable Module MUST:

- Create timetable entries
- Detect conflicts (class, teacher, room)
- Update timetable entries
- Soft delete & restore entries
- Provide weekly & aggregated views

### The Timetable Module MUST NOT:

- Perform authorization checks
- Validate user roles
- Assign subjects or teachers

---

## 5. Data Model (Conceptual)

### Timetable Entity

- id (UUID)
- schoolId
- academicYearId
- classId
- subjectId
- teacherId

- dayOfWeek (Mon–Sun)
- startTime (HH:mm)
- endTime (HH:mm)
- location?

- isDeleted
- deletedAt
- deletedBy

- createdAt
- updatedAt

---

## 6. Validation Rules

### 6.1 Time Rules

- startTime < endTime
- No overlapping time ranges

---

### 6.2 Assignment Validation

Before creating a timetable entry:

- Class must exist
- Subject must be assigned to class (via Class–Subject)
- Teacher must be assigned to subject (via Teacher–Subject)
- AcademicYear must be active or explicitly provided

---

## 7. Conflict Detection

Timetable MUST detect conflicts on:

### 7.1 Class Conflicts

- A class cannot have two sessions at the same time

### 7.2 Teacher Conflicts

- A teacher cannot teach two classes at the same time

### 7.3 Room Conflicts

- A room/location cannot be double-booked

Conflicts return structured details, not just booleans.

---

## 8. Authorization Model

Authorization is handled **outside the module** using Guards.

Expected access:

| Persona         | Access               |
| --------------- | -------------------- |
| Admin / Manager | Full CRUD            |
| Teacher         | Read own timetable   |
| Student         | Read class timetable |
| Parent          | Read class timetable |

The service layer:

- Does NOT inspect roles
- Does NOT read JWT context

---

## 9. API Specification

### 9.1 Create Timetable Entry

```
POST /timetables
```

Rules:

- All validations applied
- Conflict detection mandatory

---

### 9.2 Check Conflicts

```
POST /timetables/check-conflicts
```

Used by UI before saving.

---

### 9.3 List Timetable Entries

```
GET /timetables
```

Filters:

- academicYearId
- classId
- teacherId
- subjectId
- dayOfWeek

---

### 9.4 Get Timetable Entry by ID

```
GET /timetables/{id}
```

---

### 9.5 Update Timetable Entry

```
PATCH /timetables/{id}
```

- Conflict detection re-applied

---

### 9.6 Soft Delete Timetable Entry

```
DELETE /timetables/{id}
```

---

### 9.7 Weekly Views

#### Class Weekly Timetable

```
GET /timetables/class/{classId}/week
```

#### Teacher Weekly Timetable

```
GET /timetables/teacher/{teacherId}/week
```

#### Room Timetable

```
GET /timetables/room/{location}
```

#### Full School Timetable

```
GET /timetables/school/full
```

---

## 10. Error Handling

| Scenario            | Error           |
| ------------------- | --------------- |
| Invalid time range  | 400 Bad Request |
| Conflict detected   | 409 Conflict    |
| Assignment missing  | 400 Bad Request |
| Timetable not found | 404 Not Found   |

---

## 11. Integration With Other Modules

Timetable feeds directly into:

- Attendance
- Exams
- Homework
- Reports

Other modules must:

- Treat Timetable as read-only
- Never bypass conflict logic

---

## 12. Migration & Refactor Notes

From legacy implementations:

- Replace hard deletes with soft deletes
- Remove role checks from service
- Validate assignments via Class–Subject & Teacher–Subject

---

## 13. Final Notes for Claude Code

- Follow this document strictly
- Do NOT introduce authorization logic
- Keep Timetable as scheduling-only module

---

**This document is the single source of truth for the Timetable module.**
