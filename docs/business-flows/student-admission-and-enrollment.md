# Student Admission and Enrollment Business Flow

The only supported student-creation API is `POST /student-admissions`, called by the
`/admin/students/admission` frontend flow. The former `POST /students` and
`POST /students/with-user` endpoints are removed; no compatibility route is retained.

## Common Path

An administrator completes four guided steps in the admission workspace:

1. **Student Profile**: Enter the student's name; open additional details when needed.
2. **Guardian Link**: Search for an existing parent, add a new guardian, or continue without one. Partially entered guardian details require completion or clearing.
3. **Academic Placement**: Select one of three admission modes:
   - *Profile Only* (No academic year or grade required).
   - *Enroll Without Class* (Academic year and grade required; placement status set to `pending`).
   - *Enroll With Class* (Academic year, grade, and class required; placement status set to `assigned`).
4. **Review & Submit**: Review the student, guardian and academic selection before registering. A successful save opens the student's profile; errors leave the entered details available.

If a save has an uncertain result, the interface preserves the original request for retry or allows opening the students list. The active academic context is suggested when available and can be changed. Guardian and duplicate searches are debounced; the API still rechecks authoritative data on submission. The interface and labels support Arabic and English.

## Server Contract & Validation Rules

* `GET /student-admissions/check`: Checks email against user accounts and checks national ID and admission number within the school tenant scope.
* `POST /student-admissions`:
  - Validates request combination rules (rejects partial selections such as year without grade or class without year/grade).
  - Validates tenant ownership for academic year, grade level, class, and guardian records.
  - Serializes admission writers per school and rechecks duplicate identifiers inside the transaction. Other student-creation paths must be reviewed separately; this lock is not a database-wide uniqueness constraint.
  - For a selected class, acquires the same class-row lock used by placement and checks assigned enrollment capacity for the chosen academic year within the transaction.
  - Enforces database uniqueness on `(studentId, academicYearId)` to prevent duplicate enrollments.
  - Wraps user creation, student entity, optional `StudentAcademicYears` enrollment, and guardian links in an atomic transaction.
  - Uses `admissionKey` to return an existing admission on retry and initializes the student wallet and counters in the same transaction. The existing contract does not yet compare a retry's payload to the original; do not treat reuse with different input as verified.

## Local verification

The focused service tests and a local PostgreSQL integration test cover capacity, duplicate identity and concurrent same-key retries in the admission path. The integration fixture substitutes wallet and counter services and does not prove their real persistence. Browser checks exercise normal login, both profile-only and assigned-class registration, guardian validation, Arabic/English direction and mobile width. They do not constitute a measured usability study or validation of every role and error state.

## Deferred Placement & Bulk Placement Workflow

When class placement is deferred (`placementStatus: "pending"`):
- The student is successfully admitted and enrolled in the academic year and grade level.
- The UI displays a success feedback message leading directly to the student profile.
- **Next Workflow (Bulk Class Placement)**: Unassigned students awaiting class placement are queued for placement managers. Administrators filter unplaced students by academic year and grade level, view live class capacity counters, and perform bulk or individual section assignments.
