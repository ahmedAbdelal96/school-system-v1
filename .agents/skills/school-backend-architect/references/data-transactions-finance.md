# PostgreSQL + Prisma + transactions + school financial truth

## Schema and migrations
Inspect `nestjs-school-api-v1/prisma/schema.prisma` and all related SQL migrations, indexes and backfills before editing models. School-owned entities need validated school relationships, tenant-scoped indexes/uniques and consistent soft-delete/audit behavior. Platform/global entities may legitimately lack schoolId; document exception instead of blindly making every schoolId non-null.

**Never** edit an applied migration. Never use destructive `prisma migrate reset`, `db:reset`, TRUNCATE, unreviewed backfill or shared DB cleanup. Use separate disposable test DB, confirm connection target without exposing URL. Safe expansion: add nullable/new structure -> backfill repeatably -> validate duplicates/relationships -> strengthen constraints -> switch consumers -> retire old fields after compatibility window. Test fresh migration AND upgrade against representative prior state.

## Transactions and races
- Business rule validation must remain true at commit time. Recheck inside transaction/lock; preflight outside is only UX.
- Choose appropriate DB unique/exclusion constraint, row lock `FOR UPDATE`, CAS/version, serialized transaction with bounded retry, or ordered locking. Prisma interactive transaction is not automatically race-proof.
- Lock related entities in deterministic order. Preserve school scope in transaction client and raw SQL; explicitly investigate Prisma extension bypass.
- State machine transitions must have legal expected-state guard. Detect stale writes; 409 conflict rather than silent overwrite.
- For bulk writes specify atomic-all vs partial success, row errors, dedupe and progress behavior.
- Prove with two or more truly simultaneous requests against PostgreSQL; assert persisted final state/counter, not only responses.

## Financial safety
- Exact decimal amounts via Prisma.Decimal / numeric or documented minor units; no native float money arithmetic.
- Posted ledger journals must balance: sum debit = sum credit, including adjustments/reversals. Posted receipts and journals are immutable; correction is linked audited reversal.
- Payment, installment, cash session, wallet, invoice and journal effects must reconcile. Business status and outbox event commit atomically.
- Critical state-changing operations require durable idempotency key and uniqueness scoped appropriately by school/entity/operation; identical retry returns same result, conflicting payload returns 409. Retry and recovery survive restart.
- Concurrent wallet deductions cannot overdraw, and concurrent tuition payment/reversal cannot double settle.
- Public gateway webhook must pass entire guard chain without JWT **and** validate signature/raw body, event identity, replay protection, amount/currency and existing payment intent before posting.
- A provider success followed by local failure is a recoverable outstanding obligation, not justification to charge again.
- Document and test failed transaction, partial payment, mixed tender, double callback, reconciliation and day-close boundary; never invent a PASS.

## Safe DB verification
From `nestjs-school-api-v1`: `npx prisma validate`, `npx prisma generate`, `npx prisma migrate status`. Only in isolated authorized DB run `npx prisma migrate deploy`. Inspect EXPLAIN plans/indexes for costly tenant-scoped queries. Avoid logging sensitive rows or credentials.
