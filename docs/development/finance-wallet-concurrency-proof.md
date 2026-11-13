# Phase 9B.2.2 wallet top-up concurrency hardening

Status: **PASS**.

The wallet top-up race found during the previous Phase 9B.2 proof was fixed with PostgreSQL row-level locking. The full proof now passes against the real local development database. No database reset or production data change was performed.

## Environment and schema preflight

- `NODE_ENV=development`: passed.
- Host: `localhost`: passed.
- Port: `5432`: passed.
- Database: `smart_school_system`: passed.
- Schema: `public`: passed.
- Prisma schema validation: passed.
- Prisma migration status: database up to date.
- Prisma Client generation: passed previously after schema reconciliation.

The proof uses three independent Prisma clients. Each wallet mutation remains inside one Prisma transaction containing the wallet update, wallet transaction, ledger journal, postings, and `ledgerJournalId` link.

## Root cause

The previous `topUp` implementation read the wallet balance and then wrote a calculated value. Two concurrent requests could both read the same balance and overwrite one another while both financial histories committed.

## Architecture decision

The chosen strategy is a row-level lock:

```text
BEGIN
SELECT wallet ... FOR UPDATE
check idempotency key
calculate balanceBefore/balanceAfter
update wallet
create WalletTransaction
create Ledger Journal and Postings
link ledgerJournalId
COMMIT
```

The lock is acquired through the transaction client and is scoped by both wallet ID and school ID. This preserves exact balance snapshots and serializes concurrent mutations for the same wallet. Different wallets and schools remain independently concurrent.

The idempotency check occurs after the lock, so concurrent requests with the same key observe the committed first operation and return the same transaction rather than creating a duplicate.

## Scenario results

| Scenario | Result | Evidence |
|---|---|---|
| Last-seat concurrent deduction: 100 balance, two deductions of 80 | PASS | Exactly one request succeeded; final balance `20`; one transaction; one journal; two postings. |
| Concurrent top-ups: 0 balance, two top-ups of 100 | PASS | Both requests fulfilled; final balance `200`; two wallet transactions; two journals; each transaction linked to a journal. |
| Mixed deduction/top-up: 100 balance, deduction 80 plus top-up 100 | PASS | Both operations committed; final balance `120`; two wallet transactions. |
| Ledger failure rollback | PASS | Wallet remained `100`; no wallet transaction, journal, or posting remained. |
| Sequential idempotency | PASS | Repeated key returned the original transaction; one transaction and one journal remained. |
| Concurrent idempotency | PASS | Both requests returned the same transaction ID; final balance `100`; one transaction and one journal remained. |
| Cross-school access | PASS | Cross-tenant access was rejected; no financial records were created. |

The final real PostgreSQL run completed with **7 tests passed, 0 failed**.

## Database evidence

For the concurrent top-up scenario:

```text
Initial wallet balance: 0
Top-up A: +100
Top-up B: +100
Final wallet balance: 200
WalletTransactions: 2
Ledger Journals: 2
Ledger Postings: 4 total, 2 per journal
Orphan wallet transactions/journals from isolated proof data: 0
```

For the mixed scenario:

```text
Initial wallet balance: 100
Top-up: +100
Deduction: -80
Final wallet balance: 120
Both committed operations retained
```

## Rollback and cleanup

Ledger failures continue to roll back the wallet update, wallet transaction, journal, postings, and link as one unit.

The integration tests explicitly delete postings and journals before deleting isolated test schools because `ledger_journals` does not currently cascade from school deletion. This is test cleanup only; no production records were reset or deleted. Read-only cleanup verification confirmed zero isolated test journals, postings, and wallet transactions remaining.

## Files changed

- `nestjs-school-api-v1/src/modules/operations/wallet/wallet.service.ts`
- `nestjs-school-api-v1/src/modules/operations/wallet/wallet.service.spec.ts`
- `nestjs-school-api-v1/test/integration/wallet-concurrency-proof.integration.spec.ts`
- `nestjs-school-api-v1/test/integration/wallet-schema-smoke.integration.spec.ts`
- `docs/development/finance-wallet-concurrency-proof.md`

## Verification commands

- `npx prisma validate`: PASS.
- `npx prisma migrate status`: PASS; database schema up to date.
- `npx jest --config=jest.config.ts --runInBand src/modules/operations/wallet/wallet.service.spec.ts`: PASS — 14 tests.
- `RUN_WALLET_SCHEMA_SMOKE=true npx jest --config=jest.config.ts --runInBand test/integration/wallet-schema-smoke.integration.spec.ts`: PASS when enabled.
- `RUN_WALLET_CONCURRENCY_PROOF=true npx jest --config=jest.config.ts --runInBand test/integration/wallet-concurrency-proof.integration.spec.ts`: PASS — 7 tests.
- `npx tsc --noEmit`: PASS.
- `npm run build`: PASS.
- Focused ESLint: no errors in the changed integration tests; one pre-existing warning remains at `wallet.service.ts:479` (`no-unnecessary-type-assertion`).

## Final decision

## PASS

Top-up concurrency is now proven safe against real PostgreSQL concurrency. Wallet balance, transaction history, ledger journals, postings, idempotency, rollback, and tenant isolation are consistent in the verified scenarios. The Phase 9B.2 final verification may be re-run and Phase 9C can proceed, subject to the documented non-blocking ledger-journal cleanup risk.
# Currency verification

The PostgreSQL concurrency proof provisions `SchoolSettings.currency` explicitly and verifies wallet operations preserve that school-owned currency while retaining the existing locking and idempotency assertions.
