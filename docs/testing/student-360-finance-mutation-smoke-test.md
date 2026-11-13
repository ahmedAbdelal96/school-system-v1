# Student 360 Finance Mutation Smoke Test

Date: 2026-08-04  
Environment: development only (`localhost:8000`, `localhost:3000`, PostgreSQL `localhost:5432/smart_school_system`)  
Authenticated role: school Admin for Nile Buds Nursery - Cairo

## Safety gate

- `NODE_ENV=development` was verified.
- Backend and frontend listeners were verified on localhost ports 8000 and 3000.
- PostgreSQL was verified on localhost port 5432 with database `smart_school_system`.
- The normal Student 360 student `1ec4bf3b-489f-4709-a7f6-58ab3274c142` was not mutated.
- Two disposable students were created with `finance-smoke` admission keys and soft-deleted through the supported student endpoint after testing.

## Scenarios executed

Run `finance-smoke-20260804140142` used student `b6cf5990-29a3-4ee4-8aac-4a0703f3fbb2`.

- Invoice generation: passed; one invoice was generated for the selected school, academic year, grade, fee structure, and term.
- Partial payment of EGP 1,000: passed.
- Repeating the same payment idempotency key: returned the existing payment; no duplicate payment was created.
- Stale/over-balance payment: rejected with `Payment amount exceeds invoice outstanding balance`.
- Full payment of the remaining EGP 6,755: passed; invoice balance became zero and status became `Paid`.
- Partial waiver: passed.
- Credit adjustment of EGP 100: passed.
- Debit adjustment of EGP 50: passed.
- Second invoice cancellation: passed.
- Payment reversals and cancellation cleanup: passed.

Run `finance-smoke-installments-20260804140639` verified the corrected invoice schedule. Invoice `309e691d-148f-49ed-8c80-72677c1de9de` received three installments of EGP 2,585 with due dates `2025-10-06`, `2025-11-10`, and `2025-12-15`. The invoice and student were then cleaned up through supported cancellation and soft-delete operations.

## Isolation and permissions

- Unauthenticated ledger access returned `401 Unauthorized`.
- Attempting to generate an invoice for a student from another school returned `400 One or more selected students are outside the school scope`.
- Finance reads and writes were scoped to the authenticated school.
- The Arabic Student 360 fees tab loaded the fixture, showed localized statuses and EGP amounts, and displayed no page-level crash.

## Confirmed fixes

1. Development schema drift: `studentWallets.isFrozen`, `frozenAt`, and `frozenReason` were missing although present in Prisma and used by wallet provisioning. Added migration `20260804113000_add_student_wallet_freeze_columns` and applied it with `prisma migrate deploy`.
2. Invoice generation created no `FeeInstallments`. Invoice generation now creates the configured number of installments inside the same transaction, splits amounts to two decimal places, and distributes due dates between issue and due dates.

## Accounting note

Invoice, payment, reversal, and adjustment balances remained internally consistent. The development school has no active ledger accounts, so the finance service intentionally skipped ledger journals and emitted missing-account warnings. Journal debit/credit verification is therefore blocked until the school chart of accounts is provisioned; this is a development configuration gap, not a silent test pass.

## Cleanup

Both run-marked students are `isDeleted=true`. All generated invoices were cancelled/voided where required; payments were reversed before cancellation. No normal student or unrelated finance record was reset, reseeded, or deleted.

## Verification

- Focused finance unit tests: passed (1 suite, 4 tests).
- Prisma validation: passed.
- Prisma migration status: up to date with 31 migrations.
- Focused lint after correction: 0 errors, 11 pre-existing `require-await` warnings in the finance service.
- Backend production build: passed.
- Full backend unit command: 59 suites passed, 317 tests passed; 5 legacy integration suites failed to load because they reference removed auth/notification module paths. These failures are unrelated to this smoke test and were not hidden.
- Authenticated Student 360 Arabic finance page: loaded successfully.

Remaining verification gap: ledger journal balance assertions require configured ledger accounts in the local school and were not claimed as passed.
