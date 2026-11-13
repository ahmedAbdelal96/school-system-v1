# Historical currency resolution

The current development data contains null currency snapshots in legacy fee
records, while school currency and SchoolSettings currency disagree (`EGP` vs
`SAR`). The affected counts are recorded in
[the pre-closure audit](finance-f1-1-pre-closure-audit.md).

These records are currently classified as ambiguous. No currency is guessed and
no historical row is silently rewritten. Finance Health remains blocked until a
deterministic source is proven or an authorized, reasoned resolution workflow is
implemented.
