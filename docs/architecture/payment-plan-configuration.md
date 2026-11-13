# Payment Plan Configuration Architecture

## Status

Phase D.1 additive implementation. The existing finance chain remains authoritative:

`FeeStructure -> FeeInvoice -> FeeInstallment -> FeePayment -> Ledger`

Payment plans select the invoice schedule; they do not replace invoice, payment, or ledger ownership.

## Model

- `FeePaymentPolicies` belongs to one school and academic year and targets one academic scope: `School`, `Grade`, or `Class`.
- `scopeKey` is server-generated as `SCHOOL`, `GRADE:<gradeLevelId>`, or `CLASS:<classId>`.
- A policy is versioned and has `Draft`, `Active`, or `Archived` status.
- `FeePaymentOptions` stores multiple choices under one policy. A full-payment option has no schedule. An installment option has 2–24 explicit dated rows in `FeePaymentOptionInstallments`.
- At most one active policy exists for a school/year/scope key. The service checks this and PostgreSQL enforces it with a partial unique index.
- New invoices store `paymentPolicyId`, `paymentOptionId`, and `paymentScheduleSnapshot`. Existing invoices are not rewritten.

## Resolution

During invoice generation the server resolves the most specific active policy in this order: class, grade, school. If the year has no active policy, the existing `FeeStructure.installments` behavior remains compatible. If active policy configuration exists but a student has no matching scope, generation fails instead of inventing a schedule.

When a scope has more than one enabled option, the caller must send `paymentOptionId`; a single enabled option is selected automatically. A full-payment option creates no `FeeInstallments`. A scheduled option creates the existing installment rows using the snapshotted due dates.

## Security and integrity

Controller authorization and `FeesFinanceService.resolveSchoolScope` provide the tenant and role boundary. The payment-plan service never accepts a client school ID as authority. Academic year, grade, and class references are checked against the effective school. Drafts can be edited; active and archived versions are immutable through the update endpoint.

## Related schema alignment

The sibling-policy implementation now has its declared `SchoolSettings.siblingDiscountPolicy` JSON field. The additive migration `20260929150000_add_sibling_discount_policy` reconciled the Prisma schema and generated client without changing Payment Plan behavior.
