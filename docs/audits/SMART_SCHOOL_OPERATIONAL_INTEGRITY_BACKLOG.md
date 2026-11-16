# Smart School Operational Integrity Backlog

**Scope:** Student lifecycle and operations integrity review on `dev`.
**Evidence rule:** A row is not closed from static inspection alone; closure needs current-code reproduction and a repeatable regression test.

| Priority | Area | Current status | Evidence / dependency |
|---|---|---|---|
| P0 | Student mutation authorization, tenant isolation, profile-field allowlist | Verified locally | Method-level `VIEW/UPDATE/DELETE_STUDENTS` policies, school-scoped repository/cache reads, profile-only DTO, real HTTP guard matrix, and cross-school negative coverage. |
| P0 | Academic enrollment and placement source of truth | PARTIAL — independent review found historical summary projection gap | `StudentAcademicYears` is authoritative; enrollment, assignment, movement, removal, and promotion use transaction/history boundaries and scoped row locks. |
| P0 | Promotion history and next-year enrollment | PARTIAL — eligibility and year-ordering gaps remain | Promotion creates a target-year enrollment and `promote` history while preserving the source-year row; duplicates and ineligible students are rejected/skipped safely. |
| P0 | Student lifecycle / admission / account-state separation | PARTIAL — status/session policy needs reconciliation | Generic PATCH rejects lifecycle, academic, school, and account-binding fields; dedicated status and placement workflows remain separately owned. |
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

## 2026-11-16 independent source review — follow-up P0 corrections

**Reviewed SHA:** `86ac97bc21820cff8ae4c94e61b3bd496cbdafb7` on `dev`. This is **static GitHub source review**, not an independently executed local build or HTTP/browser test. The 5 suites/13 tests, placement 2/2, and identity 9/9 are agent-reported. The agent could not complete the final backend build rerun or student-specific real-auth/Chromium checks. None of the issues below are deemed fixed.

1. **OPEN — academic eligibility does not guard promotion:** `StudentBulkService.bulkPromote` computes `eligibilityCheck` (derived from `checkEligibility`/`bypassRequirements`) but does not use it to check academic results/approval; a source-year Active student/enrollment is eligible even without an approved promotion decision. The response `eligibilityChecked` may falsely imply academic eligibility was verified. Do not invent passing thresholds; require an authoritative decision/policy or fail closed.
2. **OPEN — year chronology and promotion outcome:** `bulkPromote` checks the source and target year differ and that `effectiveDate` is within the target year; it does not establish target-year chronological progression or an approved repeat/graduation decision. `newStatus` is also copied to the target-year enrollment, allowing non-enrollment statuses such as `Graduated` on a newly created enrollment if the status transition allows it. Reconcile promotion, repeat, and graduation semantics against approved product rules.
3. **OPEN — historical-year changes overwrite current student projection:** `StudentPlacementService.enroll` and `applyPlacement` update `Students.gradeLevelId/classId` for the supplied academic year regardless of whether that year should be the authoritative current summary. `validateAcademicContext` only validates year school/not-deleted, not a chronology/current-projection policy. An older-year enrollment/placement edit can therefore overwrite the current displayed class. Separate historical updates from current projection, using approved year lifecycle rules.
4. **OPEN — bulk status session-invalidation claim differs from implementation:** `bulkDelete` increments related `Users.tokenVersion`, but `bulkUpdateStatus` does not. Decide and enforce the intended policy for student suspended/inactive/transferred/graduated states versus account login. Avoid conflating student status with user account status; if a transition must revoke sessions, do so transactionally.
5. **OPEN — inactive student enrollment inconsistency:** `StudentPlacementService.enroll` accepts `Students.status = Inactive` yet creates `StudentAcademicYears.status = Active`. Confirm whether this is intended (academic registration independent of operational status) or an invalid transition, and enforce the decided rule.
6. **Verification truth:** The final backend build after legacy service removal was not rerun to completion. Do not reclassify as a verified post-change pass. Keep verification proportionate to the P0 fixes, using local development only; do not create hosted CI or unrelated testing campaigns.

**Next action:** A narrowly scoped P0 business-rule correction pass inside the existing student services and UI contracts. Preserve P1 Academic Year/Readiness, P2 Billing, P3 Attendance, and P4 Employee Workflow workstreams; do not prematurely advance them as closed.
