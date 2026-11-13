# Finance Currency Authority

## Decision

`SchoolSettings.currency` is the authoritative accounting/base currency for new finance operations. `Schools.currency` remains a compatibility/display mirror and must not be used to infer historical transaction currency.

New posting paths resolve currency through `resolveSchoolCurrency`, which reads the school settings value and rejects a missing value. A mismatch between `Schools.currency` and `SchoolSettings.currency` is visible as a critical Finance Health issue and blocks FullAccounting readiness. Setup/school settings writes continue to synchronize both fields for future configuration changes; existing mismatches are not rewritten automatically.

## Historical rule

Nullable currency snapshots are historical facts, not permission to guess. The F1.2 resolution table stores an immutable, school-scoped decision for a legacy row without overwriting the source row. Deterministic related-record evidence may be applied idempotently. Ambiguous rows require an authorized human decision and a reason.

## Security

All resolution and reconciliation endpoints use the current school context and dedicated finance permissions. A caller cannot select another school through the request body.
