# Backend pre-code task card — Student Billing Integration & Financial Integrity

**Task:** P2 Student Billing Integration & Financial Business Integrity correction
**Business objective / affected schools:** Generate and preview school fees against the selected academic-year placement and preserve tenant-safe financial history.
**Baseline branch/SHA and git status:** `dev` / `04f964dce6a1e05fa11b42990e558f33e959d923`; clean at task start.
**Existing checks executed / NOT RUN:** Backend unit suite (94 suites / 493 tests), backend typecheck/build, isolated PostgreSQL real-HTTP billing and placement integration, Prisma validation/generation/migration status, frontend typecheck/build, affected-file lint, and `git diff --check` passed. A finance-specific browser script is not present; the existing C5 shell script was not run because it requires configured E2E credentials and only checks page shell/responsive routes.
**Risk class:** P2 (financial correctness and tenant isolation)

## User and workflow
- Actors and allowed operations: Authorized same-school finance control users generate structures/invoices and preview sibling discounts.
- Trigger and normal workflow: Select an academic year/fee structure, resolve canonical enrollment, apply class → grade → school payment policy, then create idempotent invoices and immutable financial history.
- Correction, failure and retry behavior: Reject missing/foreign/deleted scope references; retrying the same generation request must not create duplicate obligations.
- Expected persisted result and business value: Invoice, installment, adjustment, and ledger records reflect the selected year/cohort and retain their financial history after student lifecycle changes.

## Impact tracing
- Controller/routes/DTO/guard metadata: `fees-finance.controller.ts`, structure/generation and sibling preview DTOs.
- Services/repositories and existing abstractions: `FeesFinanceService`, `PaymentPlanService`, `SiblingPolicyService`, `StudentCurrentPlacementService`, `StudentQueryService` cache.
- Prisma model/constraints/migrations: `FeeStructures`, `FeeInvoices`, `FeePaymentPolicies`, `StudentAcademicYears`; no applied migration edits.
- Outbox/jobs/webhooks/cache/sockets: Student read-cache invalidation after lifecycle/placement mutations.
- Frontend consumers/reports/other modules: Admin Finance structure, invoice generation, and sibling preview workflows.
- Docs/PRD/ADR and known tests: Finance business-flow, tenant-security, transaction, frontend quality, and risk-watchlist references.

## Mandatory invariants
- Canonical source of truth: `StudentAcademicYears` for the selected billing academic year; mutable student placement columns are compatibility projections only.
- School scope and platform operator behavior: Every structure, year, class, grade, student, policy, and invoice is validated under the resolved school scope.
- Allowed/denied role × specific record matrix: Existing Finance controller/service authorization remains in force; cross-school and deleted scope records are rejected.
- Child privacy and permitted output fields: Existing finance response shapes remain stable.
- Business status transitions: Existing invoice/payment/installment/reversal state machines remain unchanged.
- Database concurrency, locking and unique constraints: Existing generation key uniqueness is preserved and generation remains transaction-bound.
- Transaction boundary and side-effect ordering: Invoice, installment, adjustment, and ledger effects commit atomically.
- Idempotency, retry, provider reconciliation: Repeated generation with the same request fingerprint returns existing counts without duplicate obligations.
- Server pagination, indexing and large-data considerations: Student cache invalidation uses bounded version tokens, not wildcard deletion.
- Compatibility, migration and rollback/forward-fix: The nullable `financialIdentitySnapshot` field is added by forward migration `20261116170000_add_fee_invoice_financial_identity_snapshot`; existing invoices remain readable, while retry compatibility without evidence fails closed.

## Acceptance plan
- Normal journey and actual result: Generate a historical-year invoice for a student whose current projection differs; persisted invoice uses the historical enrollment scope.
- Wrong role/owner/school and nested-ID spoof: Foreign school/year/grade/class/student/structure references fail without writes.
- Duplicate and parallel requests: Sequential and concurrent generation preserve one obligation per generation key.
- Failure midway, rollback, retry, audit: Transaction rollback leaves no partial invoice/adjustment/installment/ledger side effects.
- Real database and HTTP/API evidence: Disposable PostgreSQL with real NestJS guard/controller path.
- Relevant frontend end-to-end and reporting correctness: Finance generation and sibling preview select a real fee structure/year and do not use synthetic gross defaults.
- Exact commands and expected results: Prisma validation/generation, focused Jest, real HTTP integration, frontend typecheck/build/lint, and `git diff --check`.

**Implementation approach:** Reuse the existing placement resolver and finance services. Add only the selected-year placement resolution, strict structure scope validation, bounded cache versioning, and affected frontend contract guardrails required by the findings.

## P2 corrective follow-up — financial identity and incompatible retries (2026-11-16)

### Root causes
- The deterministic generation key protected one student/structure/year/term obligation, but the existing-row check compared only core IDs and gross amount. Sibling-discount intent and the effective payment option/schedule were not part of the compatibility proof.
- Existing invoices could therefore be silently accepted after a retry toggled sibling discounts or selected another payment schedule. Recomputing current policy would also risk rewriting historical financial meaning.

### Corrections
- Added the nullable `FeeInvoices.financialIdentitySnapshot` JSONB field through the forward migration `20261116170000_add_fee_invoice_financial_identity_snapshot`.
- New invoices persist an immutable financial identity containing sibling intent/result, currency, gross/net amounts, payment policy/option and schedule fingerprint, explicit dates, and installment sequence/amount/due-date rows.
- Existing invoice reconciliation now returns `409 Conflict` for incompatible sibling intent, payment option/schedule, currency, explicit dates, changed gross amount, missing identity evidence, or inconsistent persisted sibling/installment evidence. Equivalent retries ignore mutable payment balances and legitimate later payment/allocation/non-sibling adjustment activity.
- The generation key remains unchanged: one obligation is still created per school/structure/academic-year/student/term. No frontend contract changed; the existing generation response remains `{ generated, existing, structureId }`.

### PostgreSQL/AppModule evidence
- `finance-student-billing.integration.spec.ts`: 5/5 real HTTP tests on disposable PostgreSQL. The new proof covers both sibling intent directions, sibling policy change with preserved historical adjustment, payment-option mismatch, changed installment schedule, and equivalent retry after a payment allocation and credit adjustment.
- Existing concurrent and tenant/academic-year cases remain in the same suite. No development or production database was reset or migrated.

## P2 corrective follow-up — concurrency and eligibility (2026-11-16)

### Root causes
- `generateInvoices()` used counters outside the transaction and treated one observed `P2002` as enough evidence to return. A rolled-back batch could therefore report generated work while another overlapping batch had not created every requested obligation.
- Generation resolved non-terminal selected-year enrollments, while sibling preview additionally filtered the top-level student to `status = Active`. This made preview population narrower than the actual billing population.

### Corrections
- Invoice generation now derives the exact expected generation-key set, uses bounded transaction retries after uniqueness conflicts, reconciles persisted rows after each attempt, and fails with `409 Conflict` if the complete set cannot be acknowledged. Existing invoices are validated for core financial identity and gross amount before they are counted as existing.
- Billing and sibling preview use the shared `StudentCurrentPlacementService.billingEligibleStudentWhere()` predicate. It preserves the existing non-terminal finance behavior (`Active`, `Inactive`, `Suspended` students and selected-year operational enrollment); sibling ranking still follows the approved ADR and counts only Active siblings.

### PostgreSQL evidence
- Real AppModule HTTP tests on the disposable `smart_school_system_test` database cover identical concurrent batches, `[A]`/`[A,B]`, reversed `[A,B]`/`[B,C]`, disjoint batches, completed retries, incompatible existing gross amount, foreign scope/student, different academic year, operational status combinations, sibling preview/generation parity, and persisted exact invoice sets.
