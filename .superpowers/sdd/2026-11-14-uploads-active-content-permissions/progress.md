# SDD ledger — plan: docs/superpowers/plans/2026-11-14-uploads-active-content-permissions.md

Baseline: `5ab86f7e8ab592bd0e001b735dc3849c085fc373` on `dev` after fast-forward from `origin/dev`.

Pre-flight: Task 1 shares the existing upload policy and real-auth HTTP fixtures with Task 2; Task 2's effective permission contract feeds Task 3's HTTP and documentation evidence. The binding authority is the user corrective assignment plus the updated security/integrations/testing references.

Ruling: Preserve the existing private/public upload policy and add only content-delivery classification and permission-decision semantics required by the two reviewed findings; do not broaden into unrelated user identity refactoring.

Implementation evidence:
- RED baseline reproduced active HTML/SVG acceptance, arbitrary Video MIME acceptance, missing delivery policy, and destructive upload-permission reconciliation.
- Focused unit suites passed after implementation: 3 suites / 17 tests.
- Guarded real-auth PostgreSQL integration passed: 1 suite / 7 tests, including legacy-shaped Admin/Manager rows, replay of both remediation SQL files, downgrade, stale JWT invalidation, explicit grant reapproval, active-content delivery, unrelated private-file authorization, and list/content/restore/delete/hard-delete checks.
- Forward migrations `20261114013000_reconcile_legacy_upload_permission_provenance` and `20261114014000_enforce_legacy_upload_least_privilege` were rehearsed and replayed only on `smart_school_system_test`; no development/production reset or destructive operation was used.
- Backend typecheck/build and frontend typecheck/build passed. Chromium passed against the compiled Nest API and production Next server with safe PDF preview, download fallback for mocked HTML, no dashboard-origin script execution, object URL revocation, error-tab cleanup, and en/ar direction.

Status: DONE for the assigned corrective scope; residual risk is limited to cloud storage adapters not enabled in this deployment and the separately scoped users PATCH authorization finding.
