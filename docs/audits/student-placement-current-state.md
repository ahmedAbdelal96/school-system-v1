# Student Placement Current-State Audit

## Scope and evidence

This is a read-only audit of the Prisma schema, backend services/controllers/DTOs, frontend routes/components/API hooks, and dependent academic and finance modules. No production code was changed.

## Current data model

`Students` stores a school-scoped `gradeLevelId` and nullable `classId`. `StudentAcademicYears` stores the historical enrollment relationship with nullable `academicYearId`, nullable `classId`, `schoolId`, `status`, and string `placementStatus` defaulting to `pending`.

The database has a unique constraint on `(studentId, academicYearId)`, but there is no database constraint tying `StudentAcademicYears.schoolId` to the academic year or class, no enum/check constraint for `placementStatus`, and no movement-history table. `Classes` belongs to one school and grade level and has `maxStudents`/`minStudents`.

## Existing backend behavior

### Enrollment creation

`POST /student-admissions` is the only current student creation endpoint. It:

- requires an active school academic year when enrollment is requested;
- validates school ownership of the year and grade;
- validates class ownership and grade compatibility;
- checks capacity using `Students.classId` count;
- creates `StudentAcademicYears` with the selected class and `placementStatus` (`assigned` or `pending`);
- creates the student with the same `gradeLevelId` and `classId`.

The transaction protects the multi-record create, but the pre-transaction capacity check is vulnerable to concurrent admissions. The enrollment lookup is inside the transaction, while the unique database constraint is the final duplicate protection.

### Student list and filters

`GET /students` supports school-scoped pagination, search, student status, `gradeLevelId`, and `classId`. It does not support `academicYearId`, `placementStatus`, or an explicit “unassigned” filter. The frontend student list exposes grade and class filters but no academic-year or placement filters.

### Existing class assignment

`POST /students/bulk-assign-class` accepts student IDs and one class ID. It validates that students have the same grade and active status, then bulk-updates `Students.classId` in a transaction. It does not:

- require an academic year;
- select or validate the matching `StudentAcademicYears` row;
- filter for pending placement;
- enforce class capacity transactionally;
- reject a no-op assignment explicitly;
- record a reason, effective date, actor, or movement history.

The validation path reads students and class before the update and does not lock or re-count seats inside the transaction, so concurrent assignment can overbook a class.

### Existing edit and promotion behavior

The legacy unexposed `StudentsService` and active `StudentService` update paths can change `Students.gradeLevelId` and `Students.classId`. Validation checks existence and grade/class compatibility in some paths, but does not model academic-year enrollment or protect historical academic records.

`POST /students/bulk-promote` changes the student grade and optionally class directly. It is an end-of-year operation with placeholder eligibility rules and no enrollment-history update. It must remain separate from ordinary class movement.

### Class APIs

Class APIs support CRUD, school and grade-level listing, capacity reads, and a `can-accept-students` check. These are useful for selectors and capacity display, but capacity reads are advisory and are not a safe assignment command.

## Existing frontend behavior

Existing screens are:

- `/admin/students`: list, search, grade/class/status filters, view/edit/delete actions;
- `/admin/students/admission`: profile and optional initial academic placement;
- `/admin/students/[id]`: profile view showing current grade/class, but no academic year or movement history;
- `/admin/students/[id]/edit`: general student edit form with grade/class fields;
- `/admin/classes`: class management and capacity views.

There is no dedicated unassigned-student page, bulk placement workspace, individual class-management panel, transfer dialog, movement-history view, or review-before-assignment flow.

## Confirmed gaps and risks

1. Two placement representations can diverge: `Students.classId` versus `StudentAcademicYears.classId`.
2. Current list filters cannot answer “students pending placement in year X and grade Y.”
3. Bulk assignment has no academic-year context and can operate on the wrong enrollment period.
4. Capacity is checked outside the assignment transaction and can race.
5. No individual placement/move/remove-class API exists.
6. No placement audit/history exists.
7. Grade/year changes are exposed through generic student update/promotion paths rather than a higher-risk workflow.
8. Attendance, grades, timetable, homework, reports, and finance use their own `classId`/`academicYearId` fields; there is no common placement snapshot contract.
9. Past-record behavior after a class move is not defined by the current model.
10. `placementStatus` is a nullable string, so invalid values are not prevented at the database layer.

## Reusable assets

Reuse the admission enrollment creation, school-scope decorators, class/grade query services, class capacity presentation, student repository, transaction patterns, and existing list/table components. Do not create a second student CRUD or enrollment system.

