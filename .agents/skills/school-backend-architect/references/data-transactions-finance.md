# PostgreSQL + Prisma + transactions + school financial truth

## Schema and migrations
Inspect `nestjs-school-api-v1/prisma/schema.prisma` and all related SQL migrations, indexes and backfills before editing models. School-owned entities need validated school relationships, tenant-scoped indexes/uniques and consistent soft-delete/audit behavior. Platform/global entities may legitimately lack schoolId; document exception instead of blindly making every schoolId non-null.

Inspect applied migration state and avoid changing an already-applied migration without a deliberate plan. The owner confirms the existing local project database is seed/test data and authorizes its use for development and relevant tests; do not require a separate DB per task. Check the target and impact of migrations or cleanup before running them. Prefer a focused change and test the currently supported environment; perform a clean-install or upgrade rehearsal when it is the behavior under change, not automatically for every edit.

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
- Financial obligation retries must compare immutable meaning, not only the uniqueness key: persist a financial identity snapshot for sibling-discount intent/result, currency, payment policy/option/schedule, explicit dates, and installment rows. Do not compare mutable paid/balance state; reject missing evidence or incompatible meaning with 409 and never rewrite the historical invoice.
- Concurrent wallet deductions cannot overdraw, and concurrent tuition payment/reversal cannot double settle.
- Public gateway webhook must pass entire guard chain without JWT **and** validate signature/raw body, event identity, replay protection, amount/currency and existing payment intent before posting.
- A provider success followed by local failure is a recoverable outstanding obligation, not justification to charge again.
- Document and test failed transaction, partial payment, mixed tender, double callback, reconciliation and day-close boundary; never invent a PASS.

## Safe DB verification
From `nestjs-school-api-v1`: use `npx prisma validate`, `npx prisma generate`, and `npx prisma migrate status` as applicable. Apply relevant migrations and tests to the identified existing local development target. Inspect EXPLAIN plans/indexes for costly tenant-scoped queries. Avoid logging credentials.

## Environment data classification — development seed-only (user-confirmed 2026-11-14)

**Project-specific current fact, not an eternal global assumption:** The project owner confirms that **all data presently in the Smart School development database is seed/test data, not real customer or production data.** This applies to the current development stage only; verify the actual connection/database identity before any write, and re-confirm the assumption whenever the deployment/environment changes.

Engineering implications:
1. Favor **clean schema design, trustworthy migrations, deterministic seed scripts, and reproducible fresh-database bootstrapping** over complex legacy-customer data preservation or speculative production migration machinery. Do not spend time constructing elaborate historical customer backfills when there are no customer records.
2. For a problematic migration, test the actual local development state. Do not create another database unless the owner explicitly requests it; if clean bootstrap is the actual task, use the existing environment as appropriate and report the evidence obtained.
3. The owner authorizes use of the existing local development data and does not require repeated permission for routine development or tests. Identify the configured local target and understand the effects of cleanup; do not delete unrelated files or assume permission extends to another database/environment.
4. Never assume that a different staging, shared, or future production database is seed-only. Once the first non-test customer data exists, apply full non-destructive forward-only migration and preservation requirements. Mark the transition explicitly in project documentation.
5. Acceptance for the current seed-only phase: use the existing local database and run the login, school/role/tenant/permission and workflow checks relevant to the change. Run fresh bootstrap or upgrade checks only when actually relevant. Prioritize meaningful end-to-end behavior over contrived migration archaeology.

This environment-specific exception does not weaken authorization, tenant isolation, ledger integrity, security, or test isolation.
