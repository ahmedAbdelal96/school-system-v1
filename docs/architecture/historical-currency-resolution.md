# Historical Currency Resolution

The backend exposes a dry-run under `GET /ledger/currency-resolutions/dry-run`. It classifies missing snapshots as `DETERMINISTIC`, `INHERITED-DETERMINISTIC`, `AMBIGUOUS`, or `RESOLVED`. `POST /ledger/currency-resolutions/apply-deterministic` creates only proven resolution records. It never changes a legacy invoice, payment, allocation, adjustment, or reversal.

For ambiguous rows, an authorized finance administrator uses `POST /ledger/currency-resolutions/resolve` with the entity, three-letter currency, and a reason. The unique school/entity constraint makes the decision idempotent and immutable. Every explicit resolution is audit logged.

The current development data has no reliable historical currency evidence: all affected rows are ambiguous. No automatic currency resolution was applied.
