# Smart School Operational Integrity Backlog

**Scope:** Student lifecycle and operations integrity review on `dev`.
**Evidence rule:** A row is not closed from static inspection alone; closure needs current-code reproduction and a repeatable regression test.

| Priority | Area | Current status | Evidence / dependency |
|---|---|---|---|
| P0 | Student mutation authorization, tenant isolation, profile-field allowlist | Verified locally | Method-level `VIEW/UPDATE/DELETE_STUDENTS` policies, school-scoped repository/cache reads, profile-only DTO, real HTTP guard matrix, and cross-school negative coverage. |
| P0 | Academic enrollment and placement source of truth | Verified locally | `StudentAcademicYears` is authoritative; enrollment, assignment, movement, removal, and promotion use transaction/history boundaries and scoped row locks. |
| P0 | Promotion history and next-year enrollment | Verified locally | Promotion creates a target-year enrollment and `promote` history while preserving the source-year row; duplicates and ineligible students are rejected/skipped safely. |
| P0 | Student lifecycle / admission / account-state separation | Verified locally | Generic PATCH rejects lifecycle, academic, school, and account-binding fields; dedicated status and placement workflows remain separately owned. |
| P1 | Academic-year readiness, progression policy, repeat/graduation configuration | Blocked by product policy | Requires approved school policy for eligibility, final-grade progression, repeat, graduation, and target-year setup; no automatic inference is allowed. |
| P2 | Billing readiness after placement and promotion | Deferred | Finance keeps invoice academic context; billing policy for promoted/repeated students needs a separate finance review. |
| P3 | Attendance historical snapshots after class movement | Deferred | Daily movement records lack a historical class snapshot; changing this requires a schema/product decision. |
| P4 | Employee/staff operational workflows | Deferred | Outside this focused student lifecycle assignment. |

## Regression evidence to record

- Exact branch and pushed SHA.
- Real HTTP role, permission, school, wrong-owner, and mixed-school results.
- PostgreSQL disposable-fixture enrollment/placement/promotion and capacity results.
- Backend typecheck/build/lint and frontend typecheck/build/lint/check scripts.
- Remaining policy decisions and any environment-only blockers.

## 2026-11-15 verification record

- Branch: `dev`; no `main` changes.
- Focused Jest: 5 suites / 13 tests passed, including student route metadata, profile DTO rejection, atomic bulk lifecycle writes, placement service behavior, and HTTP tenant authorization.
- Real disposable PostgreSQL: placement concurrency proof 2/2 passed against `localhost:5432/smart_school_system_test`; the test database is guarded and never targets the development database.
- Real AppModule identity regression: 9/9 HTTP/PostgreSQL tests passed, including stale-session lifecycle invalidation and password/permission authorization regressions.
- Backend `tsc --noEmit` and Nest production build passed. Frontend typecheck, lint (0 errors / 28 pre-existing warnings), and Next production build (289/289 pages) passed.
- Full student real-auth test file was prepared but the local Jest process did not produce output after the bounded diagnostic window and was stopped; it is not counted as passing evidence. The existing real-auth identity suite and the real-HTTP student authorization suite remain separately reported.
