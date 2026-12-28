# Queues, integrations, uploads, real-time, performance and recovery

## Outbox and event delivery
- Insert domain state and outbox event atomically, enqueue/deliver after commit; never make SMS/WhatsApp/email, storage or payment-provider calls inside an uncommitted database transaction.
- Assume at-least-once delivery. Workers idempotently dedupe event IDs using durable state; processing and acknowledgement must tolerate crash after side effect.
- Use bounded retries/backoff, leases, poison-event dead-letter and authorized replay. Include recovery paths, alerting and reconciliation for stuck processing.
- Workers must establish trusted tenant scope and verify resource/recipient ownership, not blindly trust schoolId carried in job payload. Recheck current recipient status/rights before notifications.
- Scope caching by school, resource, actor/permission and filters; invalidate after commit and role changes, not before.

## Payment callbacks
- Genuine external ingress cannot require an interactive JWT; review global + class-level guards and actually test anonymous HTTP path.
- Public route is still protected by provider-specific signature verification over the provider's documented signed bytes or fields, timestamp/replay controls where supported, event uniqueness, known intent, school/currency/amount match, legal state transition and atomic duplicate prevention. Fail closed when verification configuration is unavailable.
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

## File-access implementation invariants (post-hardening review)

- Upload creation/association must verify the actor's authority over the **specific related entity**, not just that a user/student/school ID is in the same tenant. Public logo/avatar publishing requires deliberate ownership or administrative capability, never generic `uploads:upload`.
- A public branding object's URL must stop being publicly accessible if the authoritative entity no longer links to that file (replacement, unlink, inactivation, or revocation), subject to a documented cache/revocation policy.
- File delivery URLs and thumbnail parameters must map to real controller routes with integration tests; test both relative and absolute `FILE_BASE_URL` and custom `API_PREFIX`. Browser clients must not get unusable /https:// links.
- Reject oversized multipart requests at the request parser/streaming boundary **before** fully buffering; enforce file format/magic/type, and ensure any image conversion updates filename extension and MIME consistently with emitted bytes.
- Physical storage deletion and DB metadata/counters must not silently diverge. Use auditable, retryable cleanup workflow or a deliberate state machine; test provider and database failures.
- Run relevant file integration checks with the existing local seed/test database and task-scoped file fixtures. Check the configured target and fixture cleanup; do not delete unrelated uploads or workspace files. Follow the owner-confirmed local testing policy in root `AGENTS.md`.

## Untrusted file preview and active content

Uploaded file bytes and MIME declarations are attacker-controlled even from authenticated staff/parents. For categories such as Other, Video, and Audio, do not allow arbitrary `text/html`, SVG, XML, or script-bearing active content to become an inline or same-origin `blob:` preview. Enforce category-aware MIME and validated content allowlists, safe `Content-Disposition` (attachment for unknown/active formats), `X-Content-Type-Options: nosniff`, appropriate private cache control, and a sandboxed, origin-isolated viewer if active formats must be supported. Browser E2E must verify a harmless active-content test file does not execute script under the dashboard origin; ensure supported image/PDF previews still function.
