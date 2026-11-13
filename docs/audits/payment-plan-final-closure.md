# Payment Plan Final Closure & Cross-Context QA

Date: 2026-09-29  
Environment: local development only  
Final decision: **BLOCKED**

## 1. Executive summary

The Payment Plan configuration layer works with the existing finance chain. The verified implementation keeps `FeeInvoice` authoritative for the receivable, `FeePayment` authoritative for collection, receipts as payment evidence, and ledger behavior behind the existing Finance Mode boundary.

The core business evidence is positive: scope precedence, lifecycle, full payment, scheduled installments, invoice snapshots, idempotent generation, partial allocation, receipt creation, sibling discounts, currency ownership, and BillingOnly behavior are verified. Closure is not granted because the second payment could not be completed through the unstable browser tab, the focused keyboard pass exposed a start-of-page `Shift+Tab` issue, the reusable C.5 runner stopped on an unrelated Management Intelligence assertion, and a real authenticated cross-school API proof was not completed.

## 2. Business flow verified

The authenticated Admin flow was verified against the local stack at `http://localhost:3001` with the Backend at `http://localhost:8000`:

1. Select an academic year and scoped fee structure.
2. Select an active Payment Plan option.
3. Generate invoices through the Finance workspace.
4. Persist the selected policy, option, dates, and scope in the invoice snapshot.
5. Post and retrieve a payment through the existing payment workflow.

The existing `FeeStructure -> FeeInvoice -> FeeInstallment -> FeePayment -> Receipt -> Ledger` chain was not replaced.

## 3. Payment Plan resolution

Focused tests passed for:

- class → grade → school precedence;
- legacy fallback when no active plan exists;
- explicit option selection when multiple options are enabled;
- automatic selection when only one option is enabled;
- schedule snapshotting;
- academic-year date validation.

The policy lifecycle remains `Draft -> Active -> Archived`, with one active policy per school, academic year, and scope key enforced by service validation and the database partial unique index.

## 4. Invoice generation

The real Admin Finance workspace generated development invoices using the active future setup:

- academic year: `2026-2027`;
- scope: KG1-A class;
- fee structure: `D2.1 Future Installment QA`;
- active option: `2 Installments`;
- scheduled dates: `2026-10-01` and `2026-10-31`.

The generation path was idempotent in the earlier D.2/D.2.1 proof. Repeating the same generation did not create duplicate invoices. The due-date field follows the selected schedule and is disabled for arbitrary manual editing.

## 5. Installment generation

The generated invoice `INV-20260929-000110` contains exactly two installments of `50` with the scheduled dates above. The UI generation flow selected the active option and displayed the schedule-derived due date. The server remains the source of truth for the schedule; no client-side due-date override was accepted.

The D.2.1 browser evidence is retained as the authoritative generation proof. No new artificial schedule was created in this phase.

## 6. Payment lifecycle

The first real payment was previously posted through the authenticated Finance UI:

- amount: `50` of `100`;
- installment 1: `Paid`;
- installment 2: `Open`;
- invoice: `Partial` with balance `50`.

The D.2.2 attempt to post the remaining `50` was not counted as a success. The browser tab became unresponsive before the request was dispatched, and the database was rechecked. The invoice still has exactly one payment, paid amount `50`, and balance `50`. No duplicate or partial second payment was created.

Therefore the final `installment 2 -> Paid` and `invoice -> Paid` transition remains unverified through the real UI in this phase.

## 7. Receipt lifecycle

Receipt creation and retrieval passed for the first payment:

- receipt: `RCPT-20260929-000002`;
- amount: `50`;
- method: `Cash`;
- the Receipt Retrieval control displayed the receipt and its amount.

No false full-payment state was observed after the incomplete second-payment attempt.

## 8. Sibling Discount integration

The earlier generic `400 Invalid data provided` was traced to schema drift: `SiblingPolicyService` referenced `SchoolSettings.siblingDiscountPolicy`, which was missing from Prisma schema and the generated client.

The additive migration `20260929150000_add_sibling_discount_policy` added the nullable JSONB field. Prisma validation, Client generation, migration deployment, build, and enabled/disabled sibling-discount generation all passed. Discount adjustments and audit metadata were produced as expected.

## 9. Finance Mode behavior

The development school is configured as `BillingOnly`. The target invoice produced zero ledger journals, which is the expected result under the existing BillingOnly policy. Focused FullAccounting tests passed for journal creation and missing-account rejection. Payment Plan code does not create a second ledger or payment source.

## 10. Arabic/English verification

The focused browser route pass covered both `en/LTR` and `ar/RTL` for:

- Payment Plan configuration;
- Finance overview;
- Payments.

The checks confirmed correct document language/direction, no raw Payment Plan translation keys, and Arabic payment-screen labels. English and Arabic translation and navigation checks passed. Arabic invoice-generation and payment mutation were not completed, so the localized mutation flow remains a blocker.

## 11. Responsive verification

A focused Playwright run exercised the three required viewports for the Payment Plan, Finance, and Payments routes:

- 1440×900;
- 1024×800;
- 390×844.

The focused run reported no horizontal overflow and correct LTR/RTL metadata across 78 of 79 checks. It did not replace the full C.5 runner because the C.5 runner stopped at an unrelated Management Intelligence drill-down assertion before completing its normal report.

Remaining gap: full interaction-level coverage of every Payment Plan modal/control at each viewport, including mobile modal actions.

## 12. Keyboard verification

Passed:

- Payment modal opens with `Enter` from the focused Post Payment button.
- Payment modal closes with `Escape`.
- Visible focus was observed during the focused route pass.

Failed/blocked:

- On the Payment Plan page, the initial `Shift+Tab` returned focus to `BODY` after the first `Tab`. This is a frontend UX/accessibility defect or an incomplete keyboard baseline, not a Payment Plan business-rule defect.
- Save Draft, Activate, Archive, option configuration, retry, and receipt retrieval were not all completed through keyboard-only interaction.

## 13. Authorization

The real Admin login reached Payment Plan configuration and Finance routes. The real Teacher login was redirected from:

- `/en/admin/fees-finance/payment-plans`;
- `/en/admin/fees-finance/payments`;

to `/en/teacher/homework`, with no Finance shell rendered.

Focused role and permission guard tests passed. The full C.5 role runner could not complete because it stopped earlier on an unrelated dashboard drill-down assertion.

## 14. Tenant isolation

Focused tenant and authorization tests passed, including rejection of conflicting `schoolId` values, company-user target requirements, WebSocket school selection, and school-scope mismatch.

A real authenticated cross-school Finance API request was not completed in this phase. An ad-hoc browser `fetch` without the frontend API client's bearer propagation returned `401`, so it is not accepted as tenant-isolation evidence. No cross-school data was modified.

## 15. Failure/recovery

The existing C.5 controlled-failure checks remain part of the previous baseline. The current reusable C.5 run stopped before those checks because its Management Intelligence drill-down expected a link that was not present on the current dashboard state.

For the Payment Plan flow:

- idempotent generation prevented duplicate invoices;
- the failed second-payment interaction left the database unchanged;
- the UI did not claim a false full-payment success;
- backend service and ledger tests passed for duplicate protection and controlled Finance Mode behavior.

Receipt-retrieval failure and a Payment Plan-specific retry interaction were not separately exercised in this phase.

## 16. Database evidence

Development identity was verified as local PostgreSQL:

- host: `localhost`;
- port: `5432`;
- database: `smart_school_system`;
- school: `8f9f075b-23a7-41dd-a0e5-7c0aa63e0876`.

No reset, truncate, or unrelated deletion was performed. The D.2/D.2.1 QA records remain intentionally retained because they provide the invoice, installment, payment, receipt, snapshot, and sibling-discount evidence for this audit.

At the final database check for `INV-20260929-000110`:

- invoice status: `Partial`;
- total: `100`;
- paid: `50`;
- balance: `50`;
- payment count: `1`;
- allocation count: `1`, allocated to installment 1;
- installment 1: `Paid`;
- installment 2: `Open`;
- ledger journal count: `0`;
- Payment Plan snapshot: unchanged with option `PLAN_2`, two dates, policy version 1.

## 17. Automated tests

Passed:

- Prisma validation;
- Prisma Client generation and additive migration deployment from D.2.1;
- focused Finance, Payment Plan, sibling-policy, ledger, auth, permission, role, persona, and tenant tests: **11 suites, 62 tests passed**;
- frontend TypeScript check;
- focused ESLint;
- i18n check;
- navigation check;
- frontend production build: **287 routes generated**;
- Backend production build.

Full Backend unit suite: **83 suites passed, 4 failed, 10 skipped; 435 tests passed, 9 failed, 47 skipped**. The four failures are pre-existing integration drift:

1. missing legacy `JwtAuthGuard` import;
2. missing notification repository;
3. missing `DigitalTuitionCheckoutService` provider in the cross-role test module;
4. missing notification idempotency service.

Full backend lint remains the documented historical debt baseline. Full frontend lint remains zero errors with existing warnings.

## 18. Regression results

No Payment Plan business-rule regression was found. Existing focused Finance and authorization tests remained green. Executive Dashboard/C.5 verification was not reclassified as a Payment Plan failure; the reusable C.5 runner stopped on a separate Management Intelligence assertion.

## 19. Remaining blockers

| Blocker | Classification | Evidence needed |
| --- | --- | --- |
| Second payment could not complete through the real UI | Test infrastructure limitation | Stable authenticated browser tab and final paid-state verification |
| Initial `Shift+Tab` returns to `BODY` on Payment Plan page | Frontend UX/accessibility defect | Keyboard interaction review and rerun |
| Full C.5 runner stops on Management Intelligence drill-down | Pre-existing repository/test infrastructure issue | Repair or update the unrelated C.5 assertion in its own phase |
| Arabic mutation flow not completed | Frontend UX/accessibility verification gap | Arabic invoice/payment/receipt mutation pass |
| Real authenticated cross-school Finance request not completed | Tenant-isolation verification gap | Company/school test account or supported authenticated API harness |
| Full backend suite has four unrelated integration failures | Pre-existing repository issue | Existing test drift/dependency repair |

## 20. Final PASS/BLOCKED decision

**BLOCKED.** Payment Plan and Finance integration are functionally sound within the evidence obtained, but the required final closure evidence is incomplete. No Payment Plan redesign or unrelated production-code change was made in this phase.

