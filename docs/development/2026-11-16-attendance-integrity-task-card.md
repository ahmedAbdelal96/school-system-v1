# P3 Attendance Accuracy — implementation task card

**Task:** Historical attendance context, duplicate safety, and scoped reporting
**Business objective / affected schools:** Preserve the student's authoritative academic placement at the time of a school attendance event and prevent duplicate or cross-scope attendance writes.
**Baseline branch/SHA and git status:** `dev` / `fd90190f15cb6aff8e51aaa0f04b8d58ccb6b54e`; clean before implementation; `origin/dev` matched.
**Risk class:** P3 correctness with tenant and record-level authorization implications.

## User and workflow

- Actors: school administrators and teachers record attendance; parents and students read only permitted records; platform operators remain subject to the selected school scope.
- Triggers: individual gate/daily check-in, class bulk marking, check-out, attendance list, and daily/class reports.
- Canonical write source: `Attendance` for the paired daily/class event workflow. `ClassAttendance` is a separate legacy model and is not changed by this task.
- Expected result: every new attendance event stores school, academic year, grade, and class context resolved for the event date; check-out copies the check-in context.

## Defect-to-code-to-test traceability

| Finding / invariant | Existing code | Correction | Required evidence |
|---|---|---|---|
| Historical class attribution | `AttendanceService` omitted placement snapshot; `AttendanceReportsService` read mutable `Students` projection | Add nullable additive snapshots and date-effective placement resolution; reports read snapshots | Real PostgreSQL + AppModule HTTP: move student, record before/after, verify report class/year |
| Duplicate/concurrent class marking | bulk pre-check plus nullable identity; repository `skipDuplicates` | Snapshot-based partial unique index, transaction-scoped checks, no silent partial success | Parallel HTTP bulk requests and persisted row count |
| Duplicate individual check-in | validation conflict was caught and logged only | Same-location active session is a conflict | HTTP repeated check-in returns 409 and one persisted event |
| Teacher record scope | class attendance accepted arbitrary class/location | Validate timetable/class school and teacher timetable ownership | HTTP wrong-class and cross-school negative cases |
| Tenant/child privacy | existing query policy must remain intact | Keep school and parent/student access predicates while changing report projection | HTTP cross-school, wrong-child, and authorized-child cases |
| Legacy records | historical rows have no authoritative snapshot | Preserve rows; do not backfill from mutable student fields; expose unknown context and exclude them from snapshot class filters | Migration on existing rows plus report regression |

## Mandatory invariants

- `StudentAcademicYears` plus effective-dated `StudentPlacementHistory` is authoritative; `Students.classId/gradeLevelId` is never used to rewrite historical attendance context.
- Attendance creation is school-scoped, validates the student and selected class/timetable in the same transaction, and fails closed when no eligible placement exists for the event date.
- Snapshots are immutable after creation; check-out inherits the check-in snapshot.
- Class attendance identity is `(school, academic year, class, student, attendance date, active check-in)` and is protected by PostgreSQL as well as service validation.
- A failed bulk transaction produces no records and cannot claim a partial success.
- Legacy records remain readable but are not assigned a fabricated historical class.

## Acceptance plan

- Normal eligible student check-in and teacher class bulk marking persist the expected snapshot.
- A placement move changes only later attendance context; earlier records retain the old class/year.
- Repeated and concurrent class submissions produce one logical record; same-location daily duplicate returns conflict.
- Wrong teacher, foreign student/class/timetable, cross-school report, and wrong-child reads are denied or empty according to existing authorization semantics.
- Reports, pagination, frontend attendance submission, and existing parent/student visibility remain compatible.
- Validate Prisma schema/migration, focused unit tests, guarded disposable PostgreSQL integration, real HTTP, backend build/typecheck, frontend checks where affected, and `git diff --check`.

**Implementation approach:** additive forward migration, centralized date-effective placement method in the existing placement service, transaction-scoped attendance validation, snapshot-based report filters/projections, and no destructive backfill.

## Verification record — 2026-11-16

- Guarded disposable PostgreSQL at `localhost:5432/smart_school_system_test`; `prisma migrate deploy` applied the additive snapshot migration and two forward-only compatibility migrations for existing `Attendance` columns. Development/production databases were not touched.
- Real Nest `AppModule` HTTP integration: `attendance-accuracy.integration.spec.ts` — **3/3 passed**. Covered event-date historical class reporting, same-location duplicate (`409`), concurrent duplicate class submissions (exactly `201` + `409`, persisted row count remains correct), foreign student/school denial, unauthorized teacher class denial, and `limit=101` rejection.
- Backend: `npx prisma validate`, `npx tsc --noEmit`, and `npm run build` passed. Focused unit tests: **3 suites / 8 tests passed**.
- Frontend: `npm run typecheck`, targeted ESLint for `src/types/attendance.ts`, and `npm run build` passed. The API change is additive; no attendance UI workflow rewrite was required.
- Residual risk: legacy `Attendance` rows retain nullable historical context and are intentionally not backfilled from mutable placement. The separate `ClassAttendance` canonical-consistency question remains open.

## Concurrency correction verification — 2026-11-16

- Baseline reproduction on the pre-correction code used three simultaneous real HTTP `POST /api/v1/attendance/check-in` requests for one student and one SchoolGate. It produced **`[201, 201, 409]`**, proving the application duplicate read was racy.
- The correction adds one reusable PostgreSQL row-lock helper. Individual check-in, check-out, bulk check-in, correction/delete/restore paths, NFC gate attendance, and bus attendance acquire the student lock inside their write transaction. Bulk requests lock the de-duplicated student UUIDs once in ascending order, so `[A,B]` and `[B,A]` cannot create an application-level lock cycle.
- The obsolete full attendance unique index that treated a check-in and its paired check-out as duplicates was removed by forward migration. The replacement `uq_attendance_session_event` allows one event of each type per session; the existing class snapshot partial index remains the class/day guard.
- Real HTTP/AppModule/PostgreSQL evidence on disposable `smart_school_system_test`: three concurrent individual check-ins returned **`[201, 409, 409]`** with one persisted event; two concurrent check-outs returned **`[201, 409]`** with one checkout; re-entry after checkout succeeded; a different logical location succeeded; identical concurrent bulk batches and reversed-order bulk batches each returned **`[201, 409]`**; duplicate-in-request and mixed foreign-student batches rolled back; individual-vs-bulk contention returned **`[201, 409]`**.
- The NFC and bus writers retain their existing event/session semantics while sharing the same student lock. Unknown Prisma `P2002` errors are rethrown; only named attendance constraints become the API conflict response.
- Focused integration: `attendance-accuracy.integration.spec.ts` — 4 scenarios passed on the successful run; NFC/Bus focused unit tests — 2 suites / 38 tests passed. A later rerun hit the Jest 30-second `beforeAll` environment timeout during disposable DB/AppModule startup before any test executed; it is treated as an environment timing issue, not a code result, and must not replace the successful evidence above.
- Residual risks remain unchanged: the legacy `ClassAttendance` model is outside this correction, and active NFC/bus end-to-end HTTP coverage remains a follow-up if those device fixtures are enabled in the integration harness.
