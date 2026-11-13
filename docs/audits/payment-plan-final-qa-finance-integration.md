# Payment Plan Final QA & Finance Integration Verification

Date: 2026-09-29  
Environment: development only  
Decision: **BLOCKED**

## Scope and environment

The verification used the local development stack:

- Frontend: `http://localhost:3001`
- Backend: `http://localhost:8000`
- `NODE_ENV=development`
- PostgreSQL host: `localhost` (`::1`), database: `smart_school_system`
- School: `8f9f075b-23a7-41dd-a0e5-7c0aa63e0876`
- Academic year: `464cf285-fe61-4bb7-a86c-5ca1ecf33937` (`2025-2026`)

No reset, truncate, or deletion was performed. QA invoices and the receipt remain as development audit data. The temporary payment-plan policies were archived and the temporary fee structure was deactivated after verification.

## Verified flow

The authenticated English finance workspace was used to:

1. Select the isolated class fee structure `75568091-b6e9-47e2-9820-114010dc60c0`.
2. Select the class-level `Full Payment` option.
3. Target class `55b70eac-6e78-4072-8306-49f5832ebcbf`.
4. Generate invoices for the 20 students in the class.
5. Repeat the same generation request.
6. Open the payment workspace, select invoice `INV-20260929-000048`, and post a cash payment of `100`.

Database evidence after the flow:

- 64 isolated invoices exist: 63 full-payment invoices and 1 installment invoice.
- The browser generation created 60 full-payment invoices for 20 students across 3 terms.
- The repeat generation did not increase the invoice count; it returned existing records through the generation-key protection.
- Full-payment invoices have `0` installment rows.
- `INV-20260929-000048` is `Paid`, with total `100`, paid `100`, balance `0`.
- Receipt `RCPT-20260929-000001` exists for the cash payment.
- The invoice retained `paymentPolicyId`, `paymentOptionId`, and a full-payment snapshot with an empty installment list.

## Resolution and snapshot evidence

Active test policies were configured at all three scopes. Direct service verification confirmed:

- Class student → `CLASS:55b70eac-6e78-4072-8306-49f5832ebcbf` policy.
- KG1 student in another class → `GRADE:e9332ba3-5aa2-4991-a68d-6d4662d0daa9` policy.
- The resolver implementation retains the school fallback when no class/grade policy matches.

The class-level policy was version 2 and won over the grade and school policies. After archiving the test policies and deactivating the test structure, the paid invoice snapshot remained byte-for-byte stable.

## Installment verification

The active class policy contained two scheduled dates. A focused development service run created invoice `INV-20260929-000064` using the installment option, with:

- installment 1: `50`, due `2025-10-01`;
- installment 2: `50`, due `2025-10-31`;
- invoice snapshot: `isFullPayment=false`, `installmentCount=2`.

The browser form could not safely generate this schedule using the current date (`2026-09-29`) because the selected academic year ended on `2026-08-31` and the test schedule dates are historical. The backend correctly rejects a schedule whose dates precede the invoice issue date. A browser proof for a future/current academic-year schedule remains outstanding.

## Defects found and fixes in this QA pass

1. Class lookup endpoints returned an API envelope while the frontend hooks treated the response as an array. This caused the invoice generation screen to fail with `classes.map is not a function`. The class response type and hooks now unwrap `response.data.data`.
2. The finance workspace referenced missing translation keys for academic terms and the empty state. English and Arabic keys were added.
3. The main finance breadcrumb passed a locale-prefixed path to a component that adds the locale itself, producing a duplicated locale. The dashboard path now uses `/admin/dashboard`.

No Payment Plan backend business rule was changed in this phase.

## Resolved integration blocker outside Payment Plans

With `Apply Automated Sibling Discounts` enabled, invoice generation initially returned HTTP 400 with the generic message `Invalid data provided`. Direct reproduction showed the root cause:

`SiblingPolicyService` selected `SchoolSettings.siblingDiscountPolicy`, but the generated Prisma Client and `SchoolSettings` schema did not contain that field. This was sibling-discount schema drift, not a payment-plan resolution defect. The additive migration `20260929150000_add_sibling_discount_policy` added the nullable JSONB field; Prisma validation, generation, migration deployment, and the backend build then passed. Enabled and disabled sibling-discount generation were both re-run successfully, with the expected invoice totals and adjustment records.

The development school is in billing-only mode and has no active `1400`/`3100` ledger accounts. Invoice/payment ledger posting is therefore intentionally skipped by the existing billing-only policy; no ledger journal was expected or created for these QA records.

## D.2.1 closure verification

The development-only setup was completed without resetting or deleting database data:

- The expired `2025-2026` academic year was closed so it could not remain the active year.
- A future active `2026-2027` academic year was created.
- A class-scoped fee structure and an active two-installment policy were created for KG1-A.
- The schedule was `2026-10-01` and `2026-10-31`; the policy was version 1 and remained active.
- The browser generated the future installment invoices through the real finance workspace. The due date field followed the selected schedule and was disabled for manual editing.

The approved payment mutation was then executed once in a fresh authenticated browser session for `INV-20260929-000110`:

- Payment: one cash payment of `50`.
- Receipt: `RCPT-20260929-000002`.
- Invoice status: `Partial`; total `100`, paid `50`, balance `50`.
- Installment 1: amount `50`, paid `50`, balance `0`, status `Paid`.
- Installment 2: amount `50`, paid `0`, balance `50`, status `Open`.
- Allocation: the payment was allocated only to installment 1.
- Payment count for the target invoice: exactly one; no duplicate payment was created.
- Payment-plan policy and option remained active and unchanged; the invoice schedule snapshot retained both due dates and policy/option identities.
- School finance mode: `BillingOnly`; ledger journals for the target invoice: `0`, as expected.
- The receipt retrieval control displayed `RCPT-20260929-000002 | Cash | 50` and the receipt summary `RCPT-20260929-000002 - 50`.

## Browser coverage and limitations

Previously verified in the authenticated browser:

- Payment-plan configuration route in Arabic/RTL and English/LTR.
- Draft → Active → Archived policy lifecycle.
- Active policy and option selection in the finance workspace.
- Full-payment invoice generation and payment posting in English.

Not fully verified in this closure run:

- Browser installment generation for a schedule valid against the current date.
- Full finance workflow at 1440, 1024, and 390 pixel viewports.
- A complete keyboard-only pass across the generation and payment modals.
- Arabic end-to-end invoice generation/payment mutation.

The first payment tab became unresponsive while a payment request was processing. A fresh authenticated tab was used for the final approved mutation and its receipt retrieval. Responsive viewport, complete keyboard-only, Arabic mutation, and tenant/permission regression coverage remain outstanding.

## Verification commands

Passed:

```text
npx prisma validate
npx prisma generate
npx prisma migrate deploy
npx prisma migrate status
npx jest --config jest.config.js src/modules/operations/fees-finance/services/payment-plan.service.spec.ts src/modules/operations/fees-finance/services/sibling-policy.service.spec.ts --runInBand
npm run build                         # backend
npx eslint <focused changed frontend files>
npx tsc --noEmit                      # frontend
npm run check:i18n
npm run check:nav
npm run build                         # frontend, 287 routes generated
```

Focused tests: 13 tests passed across the payment-plan and sibling-policy services.

Known repository baselines from the preceding stabilization work remain unchanged:

- Full backend unit suite: 83 suites passed, 4 failed, 10 skipped; failures are unrelated historical integration drift.
- Full backend lint: 1,173 historical errors and 210 warnings.
- Full frontend lint: 0 errors and 29 historical warnings.

## Final decision

**BLOCKED** — payment-plan resolution, full-payment and installment snapshots, idempotent generation, the approved real payment, receipt creation, installment allocation, BillingOnly behavior, and historical snapshot stability are evidenced. The original sibling-discount schema blocker is resolved. Closure remains blocked only because responsive viewport, full keyboard-only, Arabic mutation, and tenant/permission regression evidence has not been completed in this run.
