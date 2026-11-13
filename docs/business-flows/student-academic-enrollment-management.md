# Student Academic Enrollment and Management Flow

## Entry points

- New student: `/admin/students/admission`.
- Existing student: `/admin/students/:id`.
- High-volume placement: `/admin/students/placement`.
- Profile-only edits: `/admin/students/:id/edit`.

## Existing enrollment and placement behavior

1. Admission can create a profile only, or create a `StudentAcademicYears` row with a selected academic year and grade, optionally with a class.
2. An enrollment without a class has `placementStatus = pending` and is eligible for the placement workspace.
3. The placement service validates school/year/grade/class ownership inside transactions.
4. Assign, move, remove, and bulk assign update `StudentAcademicYears` and the current `Students` summary together.
5. Movement creates `StudentPlacementHistory` with action, old/new class, reason, effective date, and actor.
6. Generic student updates reject `gradeLevelId` and `classId` changes and direct the caller to placement workflows.

## Recommended Student 360 flow

### View

1. Open `/admin/students/:id`.
2. Load identity and selected-year enrollment summary.
3. Show current grade/class from the selected enrollment, not only from `Students.classId`.
4. Select a tab and load only that domain.

### Add enrollment

1. Choose an academic year.
2. Choose a grade level belonging to that school/year context.
3. Optionally choose a class through the placement rules.
4. Submit the dedicated enrollment command.
5. Reject duplicate enrollment and cross-school references.
6. If no class is selected, show the student as pending placement and link to the placement tab.

### Place or move

- Pending enrollment → assign to one valid class.
- Assigned enrollment → move to a different class in the same year and grade.
- Assigned enrollment → remove class, require reason/effective date, and return to pending.
- Grade/year change → stop and use a separate transfer/promotion workflow; never emulate it with a class move.

### Historical review

Use the enrollment and movement history for academic context. Attendance, grades, exams, finance, and reports must use their own stored academic year/term/class data. A changed current summary must not rewrite past meaning.

## Permission boundaries

| Action | Current evidence / recommendation |
|---|---|
| View/edit profile | Student controller auth and school access; UI should hide edit when unavailable |
| View enrollment/placement | Placement controller is Admin/Superadmin with school access |
| Assign/move/remove class | Placement commands only; reason/effective date required for move/remove |
| View attendance/grades | Existing report permissions and audience rules; preserve backend 403 behavior |
| View/edit finance | Finance-specific permissions; never infer from profile access |
| View/edit medical | Medical role/permission rules; show restricted state explicitly |
| Manage guardians | Parent module permissions and school validation |
| Manage transport/library/NFC | Their module permissions; keep mutations in those modules |
| View audit activity | Audit permission; do not expose raw internal metadata by default |

## Implementation sequence

1. Define the selected-year context and permission contract for the header.
2. Add or compose a lightweight overview response.
3. Build the URL-state tab shell and reusable loading/error/forbidden states.
4. Embed profile and academic enrollment/placement using existing services.
5. Add attendance, grades/exams, guardians, and finance summary tabs with lazy queries.
6. Add medical, homework, services, notes, and documents only after response and permission gaps are verified.
7. Add integration coverage for tenant isolation, historical context, 403 handling, and mutation invalidation.

