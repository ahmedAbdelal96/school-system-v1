# SDD ledger — plan: docs/superpowers/plans/2026-11-14-uploads-active-content-permissions.md

Baseline: `5ab86f7e8ab592bd0e001b735dc3849c085fc373` on `dev` after fast-forward from `origin/dev`.

Pre-flight: Task 1 shares the existing upload policy and real-auth HTTP fixtures with Task 2; Task 2's effective permission contract feeds Task 3's HTTP and documentation evidence. The binding authority is the user corrective assignment plus the updated security/integrations/testing references.

Ruling: Preserve the existing private/public upload policy and add only content-delivery classification and permission-decision semantics required by the two reviewed findings; do not broaden into unrelated user identity refactoring.

Implementation evidence:
- RED baseline reproduced active HTML/SVG acceptance, arbitrary Video MIME acceptance, missing delivery policy, and destructive upload-permission reconciliation.
- Focused unit suites passed after implementation: 3 suites / 17 tests.
- Guarded real-auth PostgreSQL integration passed: 1 suite / 5 tests, including legacy active-content attachment headers, upload rejection, role-switch token invalidation, explicit upload denial, and hard-delete HTTP denial.
- Forward migration `20261114012000_upload_permission_precedence` was applied only to `smart_school_system_test`; the test helper cleans that disposable database. No development/production reset or destructive migration was used.
- Browser script now contains an active-content route fixture that must prove download fallback and no dashboard-origin script execution. Fresh Chromium execution is still pending because local Nest/Next startup became non-responsive before binding ports.

Status: implementation complete; delivery evidence is READY FOR REVIEW, not DONE, until the Chromium active-content check and fresh typecheck/build gates execute successfully.
