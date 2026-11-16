# P1 Academic Year & School Readiness — Implementation Plan

Baseline: `bdd59c87d9b11998a01f982e9a46ac8a0fe8a43e`

## Task 1 — Canonical operational context

- Add a reusable school-local date resolver for current year/term.
- Make cache entries expire at the next relevant date boundary and invalidate on mutations.
- Route academic-year queries, term current lookup, school setup, student self context, and directly affected dashboard/read-model consumers through the shared contract.

## Task 2 — Year/term lifecycle integrity

- Test and enforce correct half-open date overlap semantics, lifecycle transitions, parent-year compatibility, immutable school ownership, dependency protection, and transaction-scoped school locks.
- Add only targeted forward constraints needed for active-term uniqueness and database-level overlap/active-year safety.
- Make rollover create an idempotent draft candidate without auto-closing or copying academic records.

## Task 3 — Readiness and student projection boundary

- Keep persisted setup completion separate from fresh operational readiness and expose blockers/recommended actions.
- Preserve the P0 current-summary projection rule during explicit year transitions; add a canonical reconciliation command only if the existing lifecycle needs it.

## Task 4 — Seed and affected frontend workflow

- Make the maintained Egypt seed use a controllable reference date and generate coherent previous/current/future years, terms, attendance, and academic activity.
- Correct existing academic-year/term/setup screens to show server status, readiness blockers, tenant-safe school context, and localized actionable states.

## Task 5 — Verification and delivery

- Run focused RED→GREEN tests, isolated PostgreSQL migration/concurrency checks, backend typecheck/build/lint, frontend typecheck/lint/build and relevant navigation/i18n checks.
- Update backlog, product/decision/architecture guidance and risk watchlist; commit and push only `origin/dev`, then verify SHA equality and unchanged `main`.
