# Finance Reconciliation Policy

`GET /ledger/reconciliation/dry-run` is read-only. Findings are classified as:

- safe deterministic repair: a repair whose before/after value is proven and idempotent;
- human decision: legacy source records missing a journal or authoritative currency;
- critical blocker: duplicate/conflicting source journals, unbalanced journals, or a proven integrity violation;
- informational/legacy accepted: a known historical limitation that cannot affect new posting.

`POST /ledger/reconciliation/apply-safe` requires explicit confirmation and may process only the safe deterministic bucket. It does not manufacture ledger journals, delete duplicates, rewrite posted journals, or infer ownership/currency. The current development database has zero safe deterministic repairs, so the command reports skipped findings and performs no mutation.
