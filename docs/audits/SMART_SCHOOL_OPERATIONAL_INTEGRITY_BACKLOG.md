# Smart School Operational Integrity Backlog

**Scope:** Student lifecycle and operations integrity review on `dev`.
**Evidence rule:** A row is not closed from static inspection alone; closure needs current-code reproduction and a repeatable regression test.

| Priority | Area | Current status | Evidence / dependency |
|---|---|---|---|
| P0 | Student mutation authorization, tenant isolation, profile-field allowlist | Verified locally | Method-level `VIEW/UPDATE/DELETE_STUDENTS` policies, school-scoped repository/cache reads, profile-only DTO, real HTTP guard matrix, and cross-school negative coverage. |
| P0 | Academic enrollment and placement source of truth | VERIFIED LOCALLY — operational reads use current-year enrollment | `StudentAcademicYears` is authoritative; enrollment, assignment, movement, removal, promotion, and current operational reads use transaction/history boundaries and scoped row locks. |
| P0 | Promotion history and next-year enrollment | PARTIAL — eligibility and year-ordering gaps remain | Promotion creates a target-year enrollment and `promote` history while preserving the source-year row; duplicates and ineligible students are rejected/skipped safely. |
| P0 | Student lifecycle / admission / account-state separation | PARTIAL — status/session policy needs reconciliation | Generic PATCH rejects lifecycle, academic, school, and account-binding fields; dedicated status and placement workflows remain separately owned. |
| P1 | Academic-year readiness, progression policy, repeat/graduation configuration | Blocked by product policy | Requires approved school policy for eligibility, final-grade progression, repeat, graduation, and target-year setup; no automatic inference is allowed. |
| P2 | Billing readiness after placement and promotion | VERIFIED LOCALLY — selected-year placement and billing scope enforced | Finance generation and sibling preview resolve `StudentAcademicYears` for the selected fee-structure year; deterministic generation keys prevent duplicate obligations; disposable PostgreSQL/real HTTP evidence recorded below. |
| P3 | Attendance historical snapshots, duplicate safety, and write serialization | VERIFIED LOCALLY — date-effective snapshots, scoped writes/reporting, and deterministic writer locking enforced | New Attendance academic-year/grade/class snapshots, forward-only migrations, student-row locks across manual/bulk/correction/NFC/bus writers, deterministic bulk lock order, paired-session uniqueness, teacher/tenant scope, and real AppModule HTTP coverage. Legacy rows remain readable with unknown historical placement rather than being backfilled from mutable student fields. |
| P4 | Employee/staff operational workflows | Deferred | Outside this focused student lifecycle assignment. |

## 2026-11-16 student lifecycle P0 corrective record

| Finding | Root cause | Correction / final rule | Files | Evidence / status |
|---|---|---|---|---|
| P0-A academic promotion eligibility | Promotion used Active status and source enrollment as a placeholder for academic success; no approved progression decision exists in the current grades domain. | Ordinary promotion fails closed. `bypassRequirements` is an explicit authorized administrative override only when a reason and actor are present; response reports `eligibilityChecked=false`, `eligibilityOutcome=manual_override`, and `manualOverride=true`. No invented score/attendance threshold. | `student-bulk.service.ts`, `bulk-promote.dto.ts`, `student-bulk-promotion.spec.ts` | 4/4 focused promotion tests; verified locally. Product progression policy remains P1 blocked. |
| P0-B chronology/repetition/graduation | Different year IDs did not establish chronology, grade direction, lifecycle, or operation distinction; `newStatus` mixed status changes into promotion. | Target year must be active and chronologically later; target grade must have higher configured order; repetition/backward movement and `newStatus` on promotion are rejected. Status/graduation remain dedicated workflows. | `student-academic-policy.ts`, `student-bulk.service.ts`, `academic-lifecycle.md` | Promotion unit coverage plus 3/3 PostgreSQL concurrency suite; verified locally. |
| P0-C historical projection corruption | Enrollment/placement always copied year-specific grade/class into `Students` summary fields. | `StudentAcademicYears` is authoritative; summary projection updates only for the active year containing today. Future/historical operations preserve current summary. | `student-academic-policy.ts`, placement/admission/bulk services, placement docs | Future placement test and PostgreSQL persisted-state/concurrency proof; verified locally. |
| P0-D status/auth inconsistency | Student operational state and User account/session state were not explicitly separated. | Student status does not mutate shared User authentication. Current-year enrollment status follows the operational status; self-service requires Active. Student-only soft-delete revokes token version, while multi-persona users retain unrelated access. | `student-bulk.service.ts`, `student.service.ts`, `student-self.service.ts`, enrollment decision | Focused status/self-service tests plus prior real identity HTTP evidence; verified locally. |
| P0-E inactive enrollment ambiguity | Inactive students were accepted but their enrollment was stored Active. | Inactive academic enrollment is allowed for planning/continuity and is stored Inactive; it never auto-reactivates the student or user. | `student-placement.service.ts`, `student-enrollment-rules.md` | Focused inactive enrollment test; verified locally. |
| P0-F race and promotion-history failure | Student operations did not consistently lock the student row, and the applied history constraint rejected the existing `promote` action. | Deterministic student locks, unique-conflict handling, target-class locking, and a forward-only migration allowing `promote`; source history remains intact and retries cannot duplicate target enrollment. | placement/bulk services, `20261116100000_allow_promotion_history_action`, concurrency integration | `student-placement-concurrency.integration.spec.ts` 3/3, disposable migration deploy; verified locally. |

The P1 progression-policy row remains `Blocked by product policy` intentionally: the current system has no configured authoritative decision for passing subjects, attendance, final grade, repetition, or graduation. No universal thresholds were invented.

## 2026-11-16 attendance P3 corrective record

| Finding | Root cause | Correction / final rule | Files / migrations | Evidence / status |
|---|---|---|---|---|
| Historical class attribution | Attendance reports projected mutable `Students.classId/gradeLevelId` onto old daily movement records, and writes did not capture event-time placement. | `StudentAcademicYears` plus effective-dated `StudentPlacementHistory` resolves the event-date placement. New Attendance rows persist nullable academic-year/grade/class snapshots; check-out inherits the check-in context. Legacy rows are not fabricated or backfilled. | `StudentCurrentPlacementService`, `AttendanceService`, `AttendanceReportsService`, `prisma/schema.prisma`, `20261116190000_add_attendance_historical_context` | `attendance-accuracy.integration.spec.ts`: historical pre-move event reports `Old Class`; **VERIFIED LOCALLY**. |
| Duplicate/concurrent class marking | Application pre-check plus `skipDuplicates` could silently omit rows and did not provide a database identity for the snapshot obligation. | Transaction-scoped validation, student row locks, no silent `skipDuplicates`, and a partial unique index enforce one active class check-in per school/year/class/student/date. | Attendance service/repository/validation; `20261116190000_add_attendance_historical_context` | Real HTTP duplicate returns `409` and persisted count remains `1`; **VERIFIED LOCALLY**. |
| Tenant and teacher scope | Attendance mutation/report paths did not consistently bind selected class/timetable and record school to the actor’s effective scope. | Student, class, timetable, teacher ownership, record school, report filters, and bounded pagination fail closed through existing guards/services. | Attendance service/query/controller/reports | Real AppModule HTTP foreign-school, wrong-class teacher, and `limit=101` negatives passed; **VERIFIED LOCALLY**. |
| Individual/bulk writer race and paired-session uniqueness | Individual check-in duplicate validation read before any student lock, bulk locks followed request order, and the old full unique key omitted `eventType`, rejecting legitimate check-out pairs. | A shared transaction-scoped student lock serializes every Attendance writer; bulk locks sorted UUIDs once; the obsolete index is replaced with `uq_attendance_session_event`; only named attendance uniqueness conflicts map to `409`, while unknown `P2002` errors propagate. | `AttendanceConcurrencyService`, Attendance/NFC/Bus writers, `20261116195000_reconcile_attendance_session_constraints`, `attendance-accuracy.integration.spec.ts`; baseline `[201,201,409]` vs corrected `[201,409,409]`, duplicate/reversed bulk, checkout, rollback, and individual-vs-bulk real HTTP evidence; **VERIFIED LOCALLY**. |

The separate legacy `ClassAttendance` model remains outside this focused correction; canonical one-event consistency across both models stays on the `ATTENDANCE-TRUTH` watchlist until an explicit product decision and end-to-end proof exist.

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

## 2026-11-16 focused verification record

- Branch: `dev`; starting SHA `86ac97bc21820cff8ae4c94e61b3bd496cbdafb7`; remote fetch was certificate-blocked for normal TLS, while the one-shot insecure fetch confirmed no newer `origin/dev`; no `main` changes.
- Focused Jest: 5 suites / 32 tests passed after the final code changes (admission, placement, bulk lifecycle, promotion policy, and student self-service).
- Real PostgreSQL: `student-placement-concurrency.integration.spec.ts` 3/3 passed on guarded `localhost:5432/smart_school_system_test`, including capacity races and concurrent promotion retry; `prisma migrate deploy` applied the new forward migration successfully to that disposable database.
- Backend `npx tsc --noEmit` passed after final code changes; `npm run build` passed; changed-file ESLint passed with 0 errors and 0 warnings after formatting; `git diff --check` passed.
- Frontend source consumers for promotion were not found; no frontend contract changed, so frontend build/typecheck was not rerun for this backend-only correction. Existing frontend checks remain historical evidence, not post-change evidence.

## Academic year and school readiness P1 corrective verification — 2026-11-16

| Probe | Verified correction | Evidence | Status |
|---|---|---|---|
| ACADEMIC-CONTEXT | One school/timezone-aware resolver requires active, non-deleted, date-effective year and term; cache lifetime is bounded and mutation invalidation is wired. | `academic-context.service.spec.ts` 2/2; setup, student self-service, timetable, dashboard consumers use the resolver. | VERIFIED LOCALLY |
| CALENDAR-OVERLAP | Enclosing and partial year/term overlaps are rejected with inclusive stored end-date semantics; true next-day adjacency remains valid; active term uniqueness and non-overlap are database-backed. | Repository/terms tests; corrective forward migration `20261116133000_correct_academic_calendar_inclusive_ranges`; disposable PostgreSQL constraint integration. | VERIFIED LOCALLY |
| CALENDAR-CONCURRENCY | Year/term writes lock the school row and re-read within the transaction; ownership and dependent-record protections remain enforced. | Academic lifecycle real HTTP suite 2/2 against guarded disposable PostgreSQL. | VERIFIED LOCALLY |
| ROLLOVER-IDEMPOTENCY | Rollover creates a draft candidate, never auto-closes/activates the source, and returns the exact candidate on retry. | `academic-year-bulk.service.spec.ts` 2/2. | VERIFIED LOCALLY |
| SETUP-READINESS | Setup completion state is preserved separately from operational readiness; expired/future/gap calendar states are explicit blockers. | `school-setup.service.spec.ts` 5/5; frontend review contract updated. | VERIFIED LOCALLY |
| SEED-CALENDAR | Egypt seed dates derive from `SEED_REFERENCE_DATE`, with coherent previous/current/future years and term statuses; downstream academic fixtures use the same reference. | Seed helper/source review; run command remains isolated-only and was not run against development DB. | READY FOR REVIEW |

The P1 product-policy row remains separate: promotion eligibility, repeat, graduation, and final-grade policy are not inferred by this calendar implementation.

### Academic readiness corrective verification — 2026-11-16

| Probe | Verified correction | Evidence | Status |
|---|---|---|---|
| CURRENT-PLACEMENT-READS | Admin student queries, parent child summaries/overviews, teacher rosters, homework access/submission, grade ownership checks, and executive student counts resolve the date-effective operational year and read placement from `StudentAcademicYears`; stale `Students.gradeLevelId/classId` values no longer win. Missing current-year enrollment is explicit `unassigned`/empty rather than an inferred assignment, and future/historical rows do not auto-reactivate a student. | `StudentCurrentPlacementService`, student query regression tests, authoritative filters/includes, parent/homework/grades/teacher/dashboard consumer changes. | VERIFIED LOCALLY after focused/typecheck evidence |
| CALENDAR-INCLUSIVE-ENDS | Application validation and overlap predicates treat stored `endDate` as inclusive. A shared endpoint overlaps; a period beginning the next day is adjacent and valid. The corrective migration refuses existing inclusive conflicts, replaces the applied half-open exclusion constraints, and preserves active-term uniqueness. | `academic-lifecycle.spec.ts`, academic-year repository/validator tests, `academic-calendar-inclusive.integration.spec.ts`, forward migration `20261116133000_correct_academic_calendar_inclusive_ranges`. | VERIFIED LOCALLY after disposable PostgreSQL migration/constraint evidence |

The two findings above are scoped to academic calendar and placement-read correctness. Finance, attendance-history snapshots, employee workflows, and product progression policy remain separate workstreams and are not advanced by this correction.

### Student billing integration and financial integrity correction — 2026-11-16

| Probe | Verified correction | Evidence / status |
|---|---|---|
| BILLING-YEAR-PLACEMENT | Invoice generation no longer selects `Students.gradeLevelId/classId` as billing truth. It resolves and rechecks the active enrollment for the selected fee-structure academic year, applies requested/structure class-grade scope to that placement, and rejects missing or mismatched enrollment. | `StudentCurrentPlacementService` selected-year resolver; `finance-student-billing.integration.spec.ts` real AppModule HTTP/PostgreSQL test generated a historical-year invoice while the mutable student projection pointed to a different class/grade. **VERIFIED LOCALLY** |
| FEE-STRUCTURE-SCOPE | Creation and generation validate school/year ownership, active/deleted year and grade/class references, scope shape, and class-grade consistency. Foreign students and foreign grade references are rejected before financial writes. | `finance-student-billing.integration.spec.ts` cross-school/foreign-scope negative HTTP cases; focused service and build checks. **VERIFIED LOCALLY** |
| BILLING-IDEMPOTENCY | Generation keys are deterministic per school, structure, selected year, student, and term rather than per request batch. Concurrent/repeated retries cannot create a second obligation; unique-conflict fallback counts only persisted generation keys. | Real HTTP retry: `generated=0`, `existing=1`, persisted invoice count `1`; transaction rechecks structure and placement. **VERIFIED LOCALLY** |
| PAYMENT-PLAN-SCOPE | Class → grade → school policy precedence receives canonical selected-year placement and resolves inside the generation transaction. | Payment-plan resolver integration path and full backend unit suite; no contract break. **VERIFIED LOCALLY** |
| SIBLING-PREVIEW-CONSISTENCY | Actual billing and preview use the same selected-year cohort and fee-structure amount. The synthetic `10000` gross fallback was removed; preview requires an active fee structure and the frontend disables preview until one is selected. | Real HTTP preview returned the exact structure amount (`125.5`) for the selected historical cohort; en/ar frontend Finance consumer updated. **VERIFIED LOCALLY** |
| STUDENT-CACHE-INVALIDATION | Student detail/list/search caches now include bounded school version tokens. Mutations rotate exact tokens; bulk invalidation no longer silently does nothing and never relies on wildcard/reset of unrelated modules. | `student-query.service.spec.ts` cache-hit/invalidation regression plus full backend unit suite. **VERIFIED LOCALLY** |

The forward-only migration `20261116170000_add_fee_invoice_financial_identity_snapshot` adds nullable invoice identity evidence; existing invoice, payment, installment, reversal, and ledger records remain readable. Retries against pre-migration invoices fail closed when compatibility cannot be proven. Payment, BillingOnly, and FullAccounting paths were preserved; this correction does not close the separate finance chart-of-accounts readiness workstream.

### Billing financial identity corrective verification — 2026-11-16

| Probe | Verified correction | Evidence / status |
|---|---|---|
| BILLING-SIBLING-INTENT | The retry contract distinguishes explicit sibling-discount intent from the historical discount result; changing false→true or true→false returns `409`, while a same-intent retry remains stable after the sibling policy changes. | Real HTTP test preserved the original adjustment and counts; **VERIFIED LOCALLY** |
| BILLING-PAYMENT-IDENTITY | Payment policy/option, schedule fingerprint, currency, explicit dates, and persisted installment rows are checked against immutable invoice evidence; changed options or schedule return `409`. | Real HTTP test covered full-payment vs scheduled option and an edited installment due date; **VERIFIED LOCALLY** |
| BILLING-HISTORICAL-ACTIVITY | Equivalent retries ignore mutable paid/balance state and legitimate payment allocations or non-sibling credit adjustments; no duplicate obligation or side effect is created. | Real HTTP test inserted payment/allocation/credit evidence before retry and verified counts; **VERIFIED LOCALLY** |
| BILLING-LEGACY-EVIDENCE | Existing invoices with no financial identity snapshot are not guessed compatible. | Source-level fail-closed path plus migration status on disposable PostgreSQL; **VERIFIED LOCALLY** |

No frontend contract changed: the generation response remains `{ generated, existing, structureId }`, so no frontend source edit was needed for this corrective task.
