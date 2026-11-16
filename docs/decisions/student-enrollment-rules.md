# Student Enrollment Rules & Decisions

## Architectural Decisions

1. **Decoupled Placement**:
   - Class placement is optional during admission (`classId` can be `null`).
   - `StudentAcademicYears.placementStatus` tracks placement as `"pending"` or `"assigned"`.
2. **Valid Request Combinations**:
   - Student profile only: `academicYearId`, `gradeLevelId`, and `classId` are all omitted.
   - Enroll without class: `academicYearId` and `gradeLevelId` are provided; `classId` is omitted.
   - Enroll with class: `academicYearId`, `gradeLevelId`, and `classId` are all provided.
   - Partial combinations (e.g. year without grade, grade without year, class without grade/year) are rejected.
3. **Class Capacity Check**:
   - Capacity validation is executed ONLY when `classId` is explicitly selected.
4. **Uniqueness & Duplicate Protection**:
   - Duplicate enrollments for `(studentId, academicYearId)` are blocked via service checks and database unique constraints.
5. **Tenant Isolation**:
   - Academic years, grade levels, classes, and parents must belong to the school tenant.
6. **Atomic Transaction**:
   - Student creation, optional enrollment, and guardian links execute atomically within a Prisma `$transaction`.
7. **Operationally inactive students**:
   - An `Inactive` student may be enrolled for planning or historical continuity, but the academic enrollment is stored as `Inactive`; enrollment never silently reactivates the student.
   - The student self-service persona is available only while `Students.status = Active`. User account authentication remains a separate concern, so a shared parent/staff persona is not revoked by a student status change.

## Intentionally Deferred

* **Bulk Class Placement Workflow**: Deferring class assignment is a valid success. Bulk section placement across enrolled students will be managed on a dedicated placement dashboard.
* Transport, cafeteria, activities, medical records, and fees remain separate module workflows.
