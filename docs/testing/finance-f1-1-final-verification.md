# Finance F1.1 verification

Verified against the local development PostgreSQL database only:

- Prisma validation, generation, and migration deployment pass.
- Opening-balance idempotency under two independent Prisma clients passes.
- Concurrent journal-number generation is serialized with a PostgreSQL advisory
  transaction lock.
- Trial Balance difference is zero in the isolated proof fixture.
- P&L and Balance Sheet agree with the Ledger fixture and the accounting equation.
- Existing finance/ledger unit tests remain passing.

Full authenticated browser smoke, complete historical resolution, and project-wide
lint closure remain required before declaring F1.1 closed.
