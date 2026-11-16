# P1 Academic Year & School Readiness — Task Card

**Baseline:** `dev` / `bdd59c87d9b11998a01f982e9a46ac8a0fe8a43e`, clean and synced with `origin/dev`.
**Risk class:** P1 business-integrity, tenant-isolation, concurrency, and frontend contract consistency.

## Workflow and actors

- School Admin prepares years, terms, structure, and readiness; platform operators act only with an explicit effective school context.
- The normal flow is configure -> prepare a draft future year -> configure terms/structure -> review readiness -> explicitly activate/close/reopen/archive.
- Current operational context is derived from school-local date + non-deleted `active` records; no automatic switching or closing occurs.
- Failed transitions return a validation/conflict response without partial writes; retrying a safe rollover is idempotent.

## Impact trace

- Backend: academic-year/term controllers, DTOs, repositories, lifecycle validation, school setup, student current-context consumers, rollover helper, seed.
- Persistence: existing `AcademicYears`, `AcademicTerms`, `SchoolSettings`, `StudentAcademicYears`; forward-only constraints only where needed.
- Frontend: academic-year/term forms and lists, setup review, existing current-context consumers; no new module or route.
- Security: every mutation proves effective school and target ownership; company-level requests require explicit school context.

## Canonical invariants

- One non-deleted active year per school; non-deleted year date ranges do not overlap; adjacent ranges are allowed.
- A term belongs to the same school/year, is contained by the year, does not overlap sibling terms, and follows the shared lifecycle state machine.
- Setup completion is historical persisted progress. Operational readiness is a fresh database-derived result with blockers; completion is not reset merely because the calendar moved on.
- `StudentAcademicYears` remains authoritative. `Students.gradeLevelId/classId` are updated only for the resolved current operational year.
- Historical/future records remain unchanged by current-year resolution or preparation.

## Acceptance and evidence

- Unit tests reproduce stale setup context, date-boundary cache behavior, overlap/state failures, ownership denial, rollover retry, and future projection preservation.
- Disposable PostgreSQL tests prove active-year uniqueness, overlap/term constraints, and concurrent lifecycle writes without touching the development database.
- Frontend checks cover localized status/readiness presentation, tenant-safe forms, and existing academic/setup workflows.

## Known findings at baseline

1. Setup selects arbitrary active years/terms instead of the date-effective operational context.
2. Current-year/term resolution is duplicated and cached without boundary-aware expiry.
3. Year overlap detection misses a new range enclosing an existing range; writes do not lock the school row.
4. Term writes preflight outside the transaction and permit active terms under draft years.
5. Year update does not enforce target ownership in the service and permits rebinding through `schoolId`.
6. Rollover attempts an active next year, assumes a `YYYY-YYYY` name, and is not retry-idempotent.
7. The maintained Egypt seed hardcodes an expired active year and historical term dates.
8. Frontend term creation contains a placeholder school UUID and status/readiness labels are not server-authoritative.
