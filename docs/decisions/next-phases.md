# Recommended Next Phases

## Phase 1 — Establish a reviewable baseline

- Classify the existing uncommitted changes by feature and intended release.
- Record a known-good commit or branch for backend and frontend.
- Remove/relocate temporary build and smoke artifacts only with explicit ownership review.

## Phase 2 — Authorization and tenant hardening

- Centralize effective-school resolution and eliminate inconsistent local variants.
- Define the exact elevated-role/permission policy.
- Add cross-school tests for REST, reports, websocket, uploads, queues, and company-level targeting.
- Review nullable `schoolId` models and background-job context propagation.

## Phase 3 — Academic lifecycle integrity

- Define year/term states and transitions.
- Add database/service constraints for active-year uniqueness, date containment, and overlap rules.
- Test downstream behavior when years/terms are switched, closed, restored, or deleted.

## Phase 4 — Test and build stabilization

The frontend baseline stabilization program (C.1–C.5) is now **CLOSED** within its documented scope. See [Frontend Baseline — Final Closure](../audits/frontend-baseline-final-closure.md). Future frontend work should be product/domain work unless a new regression is discovered.

Remaining Backend health work stays separate from the closed frontend baseline:

- Repair any remaining backend unit-suite gaps and maintain consistent Nest test factories/mocks.
- Continue reducing repository-wide backend lint debt without weakening important rules.
- Maintain focused seeded smoke coverage for login, tenant isolation, academic setup, attendance, grades, and finance read paths.

## Phase 5 — Product configuration and module governance

- Decide which `SchoolSettings` and `SchoolModule` fields are contractual product features.
- Expose only supported configuration in the UI and enforce feature flags server-side.
- Add a module readiness matrix with owner, API, UI, permissions, tests, migrations, and operational dependencies.

## Phase 6 — Critical financial/operational flows

- Verify payment intents, webhooks, fee allocation/reversal, ledger posting, wallets, cafeteria, NFC, and day-close behavior end to end.
- Define idempotency, reconciliation, and audit requirements before production rollout.
