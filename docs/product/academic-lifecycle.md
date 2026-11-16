# Academic Year and Term Lifecycle

## Confirmed server rules

Academic years and terms use the same typed lifecycle statuses:

`draft → active → closed → archived`

The only reopen transition is `closed → active`. Archived records are terminal. A record may remain in its current status without a write. New records preserve the existing compatibility default of `active`; administrators can explicitly create drafts.

- A school may have only one non-deleted active academic year.
- Academic years for one school may not overlap. Date endpoints use inclusive academic-year dates; adjacent periods are allowed.
- Every term belongs to one academic year and the same school as that year.
- Term dates must be ordered, contained by the academic year, and must not overlap another non-deleted term in that year. Adjacent terms are allowed.
- “Current academic year” means the non-deleted `active` year whose dates contain today. “Current term” means the non-deleted `active` term whose dates contain today inside the requested active year. No automatic close or year switching occurs.
- Closing does not delete or alter dependent academic data. Deleting a year or term is blocked when dependent records exist. Date changes and moving a year/term are also blocked when dependent records exist.
- Reopening is allowed only through the supported transition and still cannot create a second active year.

## API behavior

The backend is the source of truth. Invalid statuses, transitions, school/year mismatches, date ranges, overlaps, and protected mutations return validation or conflict errors. The current-term endpoint is `GET /academic-terms/current?academicYearId=...`.

The administration UI displays server lifecycle status rather than deriving a competing status from dates. Existing date-derived display is retained only as a fallback for legacy responses without status.

## Dependent flows reviewed

Academic years are referenced by grades, student academic-year assignments, student subjects, timetables, exams, academic calendar records, and terms. Terms are referenced by timetables and fee invoices. Timetables and grade/exam/report flows already accept academic-year/term filters, but each module still owns its detailed business validation. Attendance is commonly reached through timetable context and should not infer a different year than the timetable.

Homework/materials and several reports use academic-year filters but do not all have direct foreign keys in the lifecycle models. Finance uses nullable academic-year/term links, so missing context remains an explicit product decision for those records.

## Data safety

The migration adds indexes and a fail-safe partial unique index for one active year per school. It intentionally does not rewrite rows. If duplicate active years exist, migration application stops with an actionable error.

See [academic-year-rollover.md](../business-flows/academic-year-rollover.md) and [academic-lifecycle-rules.md](../decisions/academic-lifecycle-rules.md).

## Development seed contract

`npm run prisma:seed` now invokes the maintained TypeScript Egypt seed directly through `prisma/seed.ts`. Each seeded school receives one `closed` previous year, one `active` current year, three non-overlapping terms, and valid lifecycle statuses. The development seed uses dates through `2026-08-31` so the current-year/current-term smoke checks resolve on the development clock used for this baseline.

## Student progression boundary

The current API does not contain an approved, authoritative academic progression decision (for example, a school-configured final result policy). Therefore the bulk promotion command fails closed for ordinary requests. The existing administrative override is explicit, requires the existing school-scoped student-update authorization, requires a reason, writes `promote` history with the actor, and never changes operational student status. Repetition, graduation, and lifecycle status changes remain separate workflows until a school progression policy is approved.
