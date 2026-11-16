# Academic Placement and Inclusive Calendar Correction — Task Card

**Baseline:** `dev` / `447906aa7da4a39668cd057e6d28adba67c64884`.
**Scope:** Focused P1 correction for operational student reads and academic date-range integrity.

## Invariants

- `StudentAcademicYears` is authoritative for a student's grade/class in the date-effective active school year.
- `Students.gradeLevelId` and `Students.classId` are compatibility projections only; historical/future enrollment changes must not overwrite the current operational display.
- No current-year enrollment is represented explicitly as unassigned; no read path auto-reactivates a student.
- Stored academic-year and term dates are inclusive at both endpoints. Shared endpoints overlap; next-day periods are adjacent and valid.
- Database constraints, application predicates, and school-timezone context resolution agree on these rules.

## Affected consumers

Admin student list/search/profile, parent child summary/overview and grade ranking, teacher class roster, homework access/submission, grade ownership checks, executive dashboard student counts, academic-year/term validation, repository overlap checks, and the academic calendar migration chain.

## Acceptance evidence

- Focused unit tests cover inclusive endpoint/enclosing/adjacent behavior and canonical placement mapping.
- Guarded disposable PostgreSQL integration applies the forward migration and proves year/term overlap rejection, adjacency, and school isolation.
- Backend typecheck/build and affected frontend typecheck/build/lint/i18n checks run after the final edits.
- No development database reset or destructive cleanup is used.

## Delivery boundary

The corrective migration is forward-only and refuses existing inclusive conflicts rather than rewriting records. Finance, attendance historical snapshots, employee workflows, and progression policy remain outside this card.
