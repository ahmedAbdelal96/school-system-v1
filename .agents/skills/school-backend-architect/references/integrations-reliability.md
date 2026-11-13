# Queues, integrations, uploads, real-time, performance and recovery

## Outbox and event delivery
- Insert domain state and outbox event atomically, enqueue/deliver after commit; never make SMS/WhatsApp/email, storage or payment-provider calls inside an uncommitted database transaction.
- Assume at-least-once delivery. Workers idempotently dedupe event IDs using durable state; processing and acknowledgement must tolerate crash after side effect.
- Use bounded retries/backoff, leases, poison-event dead-letter and authorized replay. Include recovery paths, alerting and reconciliation for stuck processing.
- Workers must establish trusted tenant scope and verify resource/recipient ownership, not blindly trust schoolId carried in job payload. Recheck current recipient status/rights before notifications.
- Scope caching by school, resource, actor/permission and filters; invalidate after commit and role changes, not before.

## Payment callbacks
- Genuine external ingress cannot require an interactive JWT; review global + class-level guards and actually test anonymous HTTP path.
- Public route is still protected by HMAC/signature on RAW body, timestamp/replay controls, event uniqueness, known intent, school/currency/amount match, legal state transition and atomic duplicate prevention.
- Provider redirect and callback ordering do not prove payment. Reconcile provider-success/local-failure and retry without extra charge.
- Log metadata only, never provider credentials or raw private payload.

## Files and child privacy
- Treat application source and runtime upload data as separate classes: never use a broad `**/uploads/` ignore rule that can match `src/**/uploads/`; scope runtime ignores to the actual deployment data roots and audit source paths with `git check-ignore --no-index` plus `git ls-files`.
- Verify the complete uploads module source exists in the tracked tree and that a fresh clone, using only the tracked lockfile and files, can install dependencies, generate Prisma Client and build. A local `node_modules`, ignored source file or historical report is not reproducibility evidence.
- `src/main.ts` static `/uploads` serving must not bypass auth for sensitive medical, attendance excuse, parent or finance attachments.
- Classify public vs private objects. Private download requires authorized streaming/signed short-lived URL; enforce own school and record entitlement on direct download and delete.
- Validate file size, MIME, magic bytes, safe random names, path traversal, archive/decompression and storage quota. Audit access and deletion without exposing private content.

## Sockets, NFC, transport
- Authenticate websocket handshake, token expiry/revocation and operation-level role/record authorization. Recheck school, bus trip and class on every room join; room names are tenant-scoped.
- Reject forged or repeated NFC scans, out-of-order boarding/alighting and wrong school/route events. Record authoritative event/correction audit.

## Runtime quality
- Logs: structured request ID, route, status, latency and bounded nonsensitive context; redact JWT, password, child personal details, national IDs, medical and payment fields.
- Metrics: p50/p95/p99 API, N+1 count, DB duration/lock waits, queue lag/retries/dead letters, cache hit, failed callbacks, reconciliation mismatches.
- Performance: bounded collections, selective fields, grouped query rather than per-row N+1, representative EXPLAIN ANALYZE on test data, correct school-filter indexes. Never remove auth for speed.
- Graceful shutdown drains or safely releases workers, sockets and database; liveness read-only, readiness validates dependencies without mutating.
- UTC timestamps persisted; school-local date/academic calendar context explicitly handled. Cache is not source of truth.
