# Partner Self-Service Verification

## Automated checks

The focused unit suite covers self identity resolution, projections, ownership
guards, and delegation to the shared redemption service. The real PostgreSQL
integration suite covers:

- Partner A versus Partner B in one school;
- Partner versus another school;
- no unrestricted nested student data in self redemption projections;
- validation of own and rejection of foreign offers;
- concurrent last-use redemption with one success and one conflict;
- final usage count and cleanup after the race.

The fixture uses deterministic marker data in the development database and
removes users, partners, offers, redemptions, obligations, settlements, and
history created by the proof.

## Commands and results

```text
npx prisma validate                         PASS
npx prisma generate                         PASS
npx prisma migrate deploy                   PASS
npx prisma migrate status                   PASS
npx eslint <changed Partner files>          PASS
npm run build                               PASS
npm test -- --runInBand <focused suites>    PASS
npm run test:unit -- --runInBand            PASS (66 suites, 344 tests)
RUN_PARTNER_SELF_SERVICE_PROOF=true npx jest \
  --config=jest.config.ts --runInBand \
  test/integration/partner-self-service.integration.spec.ts PASS (3 tests)
```

An authenticated HTTP smoke test also passed for login, `/auth/me`, profile,
dashboard, offers, and settlements. The isolated marker fixture was removed;
credentials and tokens are intentionally not recorded.

## Deferred verification

NFC device integration, mobile UI, and Finance Ledger payment mapping remain
outside this phase. They must call or preserve the same server-side ownership
and financial boundaries when implemented.
