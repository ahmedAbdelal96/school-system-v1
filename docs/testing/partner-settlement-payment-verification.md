# Partner Settlement Payment Verification

## Development database guard

The proof runs only when `RUN_PARTNER_SETTLEMENT_PAYMENT_PROOF=true` and
asserts:

- `NODE_ENV=development`;
- host `localhost`;
- database `smart_school_system`;
- PostgreSQL port `5432`.

It does not reset, reseed, truncate, or repair existing Finance data. Fixtures
use a unique `M5_PARTNER_SETTLEMENT_TEST_<timestamp>` marker.

## PostgreSQL proof

`test/integration/partner-settlement-payment.integration.spec.ts` passed five
scenarios:

1. approved settlement posts one balanced journal, writes debit/credit lines,
   creates audit/outbox records, and becomes visible as `PAID` in Partner
   self-service reads;
2. same-reference retry is idempotent, while a different retry conflicts and
   creates no second journal;
3. missing/invalid mapping, cancelled state, and currency mismatch fail closed
   with no journal and no paid transition;
4. a foreign-school settlement is rejected without mutation;
5. two independent Prisma clients race on one settlement, producing exactly
   one success, one conflict, one paid settlement, and one journal.

Fixtures restore the previous school mapping and remove only marker users,
Partners, accounts, settlements, lines, journals, postings, audit rows, and
outbox rows created by the proof. The cleanup is development-only fixture
cleanup; no normal Finance records are modified.

## Commands

```text
npx prisma validate                         PASS
npx prisma generate                         PASS
npx prisma migrate deploy                   PASS
npx prisma migrate status                   PASS
npm test -- --runInBand <focused suites>    PASS (22 tests)
RUN_PARTNER_SETTLEMENT_PAYMENT_PROOF=true \
  npx jest --config=jest.config.ts --runInBand \
  test/integration/partner-settlement-payment.integration.spec.ts PASS (5 tests)
npm run test:unit -- --runInBand            PASS (67 suites, 346 tests)
npx eslint <M5 changed files>               PASS (0 errors, 0 warnings)
npm run build                               PASS
```

The existing Ledger unit suite and Partner authorization metadata test also
pass. The older Partner Management concurrency integration was attempted and
still has pre-existing fixture-isolation/count assumptions outside the M5
payment path; it is not used as evidence for the M5 payment proof.
