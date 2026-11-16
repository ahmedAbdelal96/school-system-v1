# Domain architecture, business ownership and system impact

## Current topology (verify at each task)
NestJS application: `nestjs-school-api-v1/src/app.module.ts`. Backend domains under `src/modules`: `platform` for identity, roles, school setup, governance; `people` for admissions/students/guardians/teachers; `academics` for years, terms, classes, timetable, attendance, homework, exams/grades; `operations` for finance/ledger, wallet, transport, medical, library, cafeteria/NFC; `engagement` for messaging, announcements, notifications and complaints. DTOs and service patterns differ in legacy modules; inspect code, do not impose blind structural churn.

## Ownership law
- Define one authoritative writer per domain aggregate and an explicit lifecycle. Controllers handle transport, DTOs validation, services domain policy, repositories/Prisma persistence.
- Cross-module mutations must pass through owning service or deliberate transactional orchestration, never copy/paste direct writes to someone else's tables without an approved integration boundary.
- Changes must trace **entrypoint -> actor -> effective school -> resource owner -> transactional write -> audit/outbox -> projection/report/cache -> other personas/frontends**.
- Reuse established policies, tenant resolvers, DTOs and services; do not introduce parallel business definitions.
- Existing large legacy services can be decomposed **under characterization tests and parity proof**; avoid full rewrite while fixing narrow defects.
- Distinguish canonical state from projections and counters. Derived status/totals must reconcile against primary data.
- Do not make frontend authoritative for fees, grades, school access or entity state.

## Domain invariants to test
1. **Admission/enrollment:** draft/profile-only/enrolled transitions, deduplication, guardian relations, authorized school and class assignment, atomic class capacity, active academic year.
2. **Student 360:** underlying student, year placement, guardian, attendance, grade and financial records must consistently refer to same student/school. Protect medical and sensitive notes with field-level rules.
3. **Timetable:** no overlapping teacher/class/room slots within relevant term/year. A pre-transaction conflict check is not race safety.
4. **Attendance:** identify one canonical attendance source (daily vs class vs gate/NFC) and explicitly map secondary projections and reports. No contradictory facts.
5. **Grades:** published/locked results have controlled amendment with attribution; teachers only operate authorized class/subject assignments.
6. **Transport:** driver/supervisor uses own school/route/trip; protect student whereabouts, safe boarding/alighting state, avoid duplicate scans.
7. **Library/cafeteria:** loan/stock and wallet deduction stay valid with simultaneous operations.
8. **Financial ledger:** canonical journals, tuition invoices and payment status stay reconciled across modules.

### Student billing placement and cache rule

Finance billing and sibling-discount preview must resolve `StudentAcademicYears` for the selected fee-structure academic year. `Students.gradeLevelId` and `Students.classId` are compatibility projections and must not select a historical/future billing cohort. Validate school/year/grade/class ownership and scope before writes, recheck placement and active structure inside the transaction, and derive deterministic generation keys from school + structure + year + student + term so retries cannot create duplicate obligations. Student read caches must use bounded, exact version tokens for school invalidation; wildcard deletion and no-op bulk invalidation are not acceptable.

Bulk invoice generation must reconcile the complete expected generation-key set after a transaction conflict. A rolled-back attempt must not leak its counters into the response; bounded retries may recover overlapping batches, but an incomplete set must return an explicit conflict. Existing generation keys are historical financial obligations: validate their school, student, year, term, structure, and gross amount before counting them as existing, and never overwrite them. Billing and sibling preview share the non-terminal selected-year population predicate; sibling ranking remains Active-only where the approved sibling-discount policy requires it.

### Student academic progression and projection rule

`StudentAcademicYears` is the authoritative record for a student's grade/class in a named academic year. `Students.gradeLevelId` and `Students.classId` are current-summary projections only: a transaction may update them when the selected year is the non-deleted active year containing today, but historical corrections and future-year preparation must leave them unchanged. Promotion is distinct from repetition, graduation, withdrawal, and operational status changes. If no approved progression policy exists, promotion must fail closed; an administrative override must be explicit, authorized, reasoned, actor-audited, chronologically valid, and concurrency-safe.

### Academic context and operational readiness rule

The operational academic context is resolved centrally per school: the record must be non-deleted, `active`, and contain the current calendar date interpreted in the school's configured timezone. Terms use the same rule and must belong to that year. Do not substitute “latest active” for “current,” do not silently fall back to the first term, and bound cache lifetime so a date/term boundary cannot remain stale indefinitely. Setup completion is a durable configuration milestone; operational readiness is a derived, date-sensitive result with explicit blockers and must not be reset merely because another setup step is saved.

Academic years may not overlap within a school; terms may not overlap within a year, and each non-deleted year has at most one active term. Enforce these invariants in application transactions with school serialization and in PostgreSQL constraints. Rollover is idempotent and produces a draft candidate; it never implicitly closes or activates a year.

Stored academic calendar dates are inclusive at both ends. Application overlap checks use `startA <= endB && endA >= startB`; PostgreSQL discrete date exclusion constraints use `daterange(startDate, endDate, '[]')`, which still permits true next-day adjacency. Current student display/read paths resolve the date-effective school year and use `StudentAcademicYears` as canonical placement; `Students.gradeLevelId/classId` are compatibility projections and a missing current enrollment must remain explicitly unassigned.

## Safe refactoring rules
- Map all direct/indirect callers, jobs and UI routes before altering service signature.
- Preserve observable behavior except requested fixes; capture fixtures and contract tests.
- Build smaller domain services by ownership; no generic utility dumping ground, no hidden circular NestJS dependencies.
- Define error paths, retries, cancellation, corrections and permission changes as part of the business workflow.
- For significant ownership changes, use `docs/decisions/ADR_TEMPLATE.md` and update applicable product documentation.
