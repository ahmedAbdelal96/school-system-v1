# Finance Accounting Verification

## Focused evidence

The development-only F1 proof uses the real PostgreSQL database and creates marker accounts, a period, a user, and journals. It verifies open-period posting, closed-period rejection, controlled reopen, manual-journal balance/idempotency, cleanup, and readiness gap reporting.

The partner proof uses two Prisma clients and verifies school-to-partner and partner-to-school directions, mapping separation, payment serialization, reversal, audit/history/outbox evidence, and cross-school rejection.

## Required future evidence

Add browser evidence for an authorized finance user, a forbidden non-finance user, invoice-generation retry, wallet top-up retry, and concurrent fee invoice generation before declaring the whole finance program closed.
