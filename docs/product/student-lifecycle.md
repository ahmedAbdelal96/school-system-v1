# Student Lifecycle & Admission Architecture

## Separation of Concerns

The canonical and only frontend entrypoint for new students is `/admin/students/admission`.

The student lifecycle decouples three distinct administrative concerns:

1. **Student Profile Registration**: Creates the core user and student record (along with guardian links). Can occur independently of academic enrollment.
2. **Academic Enrollment**: Links a student to an active academic year and grade level (`StudentAcademicYears`).
3. **Class Placement**: Assigns a student to a specific class section (`classId`). Class placement can occur immediately during admission or be deferred (`placementStatus: "pending"`).

## Operational Statuses

* **Admission Status (`Students.admissionStatus`)**:
  `draft` → `pending_documents` → `enrolled` → `withdrawn` | `graduated`.
* **Placement Status (`StudentAcademicYears.placementStatus`)**:
  * `pending`: Student is enrolled in academic year and grade level, awaiting class assignment.
  * `assigned`: Student is placed into a specific class section.

## Admission Modes

Administrators can choose one of three distinct admission flows:
1. **Profile Only**: Creates student user and record without creating a `StudentAcademicYears` record.
2. **Enroll Without Class**: Requires `academicYearId` and `gradeLevelId`. Creates `StudentAcademicYears` with `classId: null` and `placementStatus: "pending"`. Class capacity checks are skipped.
3. **Enroll With Class**: Requires `academicYearId`, `gradeLevelId`, and `classId`. Performs class capacity validation and sets `placementStatus: "assigned"`.

Related: [Student admission and enrollment](../business-flows/student-admission-and-enrollment.md) and [enrollment rules](../decisions/student-enrollment-rules.md).
