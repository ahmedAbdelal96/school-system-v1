# Student Admission and Enrollment Business Flow

The only supported student-creation API is `POST /student-admissions`, called by the
`/admin/students/admission` frontend flow. The former `POST /students` and
`POST /students/with-user` endpoints are removed; no compatibility route is retained.

## Common Path

An administrator completes four guided steps using the reusable wizard:

1. **Student Profile**: Enter student identity, contact details, national ID, and date of birth.
2. **Guardian Link**: Search for an existing parent or create a new guardian inline.
3. **Academic Placement**: Select one of three admission modes:
   - *Profile Only* (No academic year or grade required).
   - *Enroll Without Class* (Academic year and grade required; placement status set to `pending`).
   - *Enroll With Class* (Academic year, grade, and class required; placement status set to `assigned`).
4. **Review & Submit**: Review student details and placement readiness status before submitting.

## Server Contract & Validation Rules

* `GET /student-admissions/check`: Checks email, national ID, and admission number for duplicates within the school tenant scope.
* `POST /student-admissions`:
  - Validates request combination rules (rejects partial selections such as year without grade or class without year/grade).
  - Validates tenant ownership for academic year, grade level, class, and guardian records.
  - Runs class capacity validation ONLY when `classId` is provided.
  - Enforces database uniqueness on `(studentId, academicYearId)` to prevent duplicate enrollments.
  - Wraps user creation, student entity, optional `StudentAcademicYears` enrollment, and guardian links in an atomic transaction.
  - Uses `admissionKey` for safe retries and initializes the student wallet and counters in the same transaction.

## Deferred Placement & Bulk Placement Workflow

When class placement is deferred (`placementStatus: "pending"`):
- The student is successfully admitted and enrolled in the academic year and grade level.
- The UI displays a success feedback message leading directly to the student profile.
- **Next Workflow (Bulk Class Placement)**: Unassigned students awaiting class placement are queued for placement managers. Administrators filter unplaced students by academic year and grade level, view live class capacity counters, and perform bulk or individual section assignments.
