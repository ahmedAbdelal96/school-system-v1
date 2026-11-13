# Payment Plan and Simplified Fee Collection

## Current-state study and implementation design

Status: discovery and design only. No production code, schema, migration, seed, API, frontend behavior, package, or database was changed for this study.

This document separates confirmed repository facts from recommendations and decisions that still require product approval.

## 1. Executive Summary

### CURRENT FACT

The system has an operational student billing chain:

`FeeStructures -> FeeInvoices -> FeeInstallments -> FeePayments -> FeePaymentAllocations`.

It also has credit/debit adjustments, payment reversals, day-close operations, finance reports, a student ledger read model, parent/student finance views, online payment intents, and a separate student wallet/funding flow.

The current implementation is student-invoice-centric. A fee structure can be scoped to a school, grade, or class and can specify an amount and installment count. Invoice generation creates one student invoice, optionally per academic term, and derives installment rows by dividing the invoice balance across the configured count. There is no first-class `PaymentPlan` entity, no plan assignment record, no plan-level status, and no dedicated plan management workspace.

### RECOMMENDATION

Introduce a small, academic-year-scoped payment-plan configuration and assignment layer that reuses the current fee structure, invoice, installment, payment, adjustment, reversal, and ledger boundaries. The first release should simplify the common school workflow rather than create a recurring billing engine or a second accounting system.

The recommended operational model is:

1. An accountant configures a small set of school-approved plans for an academic year.
2. Each plan defines the number and timing of installments for a fee package, not a new money ledger.
3. The school assigns a plan while generating or preparing a student invoice.
4. The existing invoice remains the financial obligation and the existing installment rows remain the collection schedule.
5. Payments, waivers, adjustments, reversals, reports, and ledger postings continue to use their existing source records.

### PRODUCT DECISION REQUIRED

The product owner must decide whether a plan is only a reusable schedule template or whether it also represents a student-specific commercial agreement. This study recommends the template-first model for the initial phase; a student-specific agreement is only needed if schools must preserve negotiated exceptions and approvals as a separate business record.

## 2. Current Finance Architecture

### CURRENT FACT

The main backend finance surface is `src/modules/operations/fees-finance`.

Important services and boundaries are:

| Area | Current implementation |
| --- | --- |
| Fee setup | `FeesFinanceService.createStructure` and `listStructures` |
| Invoice generation | `FeesFinanceService.generateInvoices` |
| Invoice operations | list, detail, lock, unlock, cancel, reopen, waive |
| Installments | generate with invoice, regenerate unpaid schedule, move due date, split, merge |
| Payments | `postPayment`, receipt, reallocate, reverse |
| Discounts | sibling policy preview/evaluation and credit adjustment during invoice generation |
| Reporting | `finance-reports` overview, trends, aging, overdue, lifecycle, operations |
| Ledger | `operations/ledger`, with school currency and finance-mode readiness boundaries |
| Wallet | `operations/wallet` and `wallet-funding`; separate stored-value flow |
| Audience finance | parent and student summary, invoices, installments, payments, ledger, and payment intents |

Relevant frontend surfaces include:

- `src/features/fees-finance/components/FeesFinancePage.tsx`
- `src/features/fees-finance/components/AudienceFinanceDetails.tsx`
- `src/features/fees-finance/components/ParentFinanceOverviewView.tsx`
- `src/features/finance-reports/components/FinanceOverviewReportsPage.tsx`
- `src/features/students/components/student-360/tabs/FeesAccountTab.tsx`
- parent and student finance routes under `src/app/[locale]/parent`, `src/app/[locale]/student`, and admin fees/finance routes.

### CURRENT FACT

The ledger is not the source used to calculate ordinary invoice balances. The finance service derives invoice state from invoice headers, installment balances, payments, reversals, and adjustments. Ledger journals/postings are an accounting projection/boundary for operations that are configured for it.

### RECOMMENDATION

Keep the future plan feature above the existing finance command boundary. A plan command may create or update billing schedule metadata and call invoice-generation logic, but it must not directly create ledger postings or mutate payment balances outside the existing finance service.

## 3. Current Fee/Billing Lifecycle

### CURRENT FACT

The current flow is:

1. Create a `FeeStructures` row with school scope, optional academic year/grade/class, fee type, title, amount, currency compatibility input, and installment count.
2. Select a structure and generation scope.
3. Generate invoices for selected students. Terms can produce one invoice per selected term; otherwise one invoice is generated without a term target.
4. Create `FeeInstallments` rows from the invoice amount and due-date range.
5. Accept an idempotent payment and allocate it explicitly or automatically to installments.
6. Recalculate overdue state.
7. Apply credit/debit adjustments or a waiver operation.
8. Reverse or reallocate payments when correction is needed.

The backend now has a generation key/idempotency path in the current implementation, although older finance documentation still contains pre-idempotency observations. The current code should be treated as the source of truth.

### CURRENT FACT

Academic year and term fields on invoices remain nullable. Generation validates selected structure/term relationships, but invoice generation is not universally an enrollment-driven process.

### RECOMMENDATION

The first payment-plan implementation should require an academic year for new plans and new plan-driven invoice generation, while preserving the existing compatibility path for legacy invoices. It should not silently backfill or reinterpret old invoices.

## 4. What “Invoice” Means in This System

### CURRENT FACT

`FeeInvoices` is a student-scoped charge header. It stores:

- school and student ownership;
- optional academic year and term;
- optional source structure;
- invoice number;
- currency snapshot;
- gross/paid/balance amounts;
- issue and due dates;
- open/partial/paid/overdue status;
- separate lock, void, close, and reopen flags.

There is no invoice-items model. The invoice title and total amount represent the charge at header level; installment rows represent scheduled portions of that charge.

### RECOMMENDATION

For the next phase, an invoice should continue to mean “the student’s school receivable/charge.” A payment plan should not replace an invoice and should not be treated as a payment receipt. The plan supplies schedule and policy context; the invoice records the amount owed.

### PRODUCT DECISION REQUIRED

Confirm whether parent-facing language should say “invoice,” “fee statement,” or “payment schedule.” The backend can retain `FeeInvoices`; the UX can use simpler localised language without changing accounting semantics.

## 5. Current Payment Model

### CURRENT FACT

`FeePayments` belongs to one school, invoice, and student. It stores amount, server-side payment timestamp, receipt number, method, optional reference/note, idempotency key, currency snapshot, receiver, and reversal state. `FeePaymentAllocations` connects a payment to installments.

Payments are not owned by a family account. Parent users reach a child’s invoice/payment view through `ParentStudents` authorization, and audience payment intents still resolve to a specific student and invoice set.

### RECOMMENDATION

Keep payments student/invoice-owned in the first plan release. If a parent pays several children in one checkout, retain the existing multi-invoice intent behavior and create the final financial records per student/invoice. Do not introduce a family receivable or family ledger unless a later product decision requires consolidated legal billing.

## 6. Current Payment Method Model

### CURRENT FACT

The Prisma `PaymentMethod` enum supports `Cash`, `Card`, `Online`, and `BankTransfer`. The admin payment form exposes all four. Parent audience payment intents intentionally expose a narrower `Online`/`Cash` DTO surface, while digital tuition checkout normalizes supported online/card/bank values through its own gateway boundary.

### RECOMMENDATION

Payment method must remain a property of the payment transaction, not of the plan. A plan can state that certain methods are accepted only if the school explicitly needs that policy, but the first release should use the existing payment-method configuration and validation.

### PRODUCT DECISION REQUIRED

Decide whether plan-level “accepted methods” is needed. It should be deferred unless schools demonstrably require, for example, “installment 1 online, later installments cash.”

## 7. Current School Settings Model

### CURRENT FACT

`SchoolSettings` is one row per school. It currently includes locale, timezone, date/time formats, authoritative currency, finance mode, setup progress, school-day defaults, module flags, and other school configuration. It is not academic-year-scoped.

The guided school setup service reads current academic year/term, school structure, grading, and finance readiness and exposes a readiness state. Currency is locked after financial activation by server-side checks.

### RECOMMENDATION

Do not store academic-year-specific payment schedules directly in `SchoolSettings`. Keep global finance preferences there, but place plan definitions in the finance domain and attach them to a specific academic year. This avoids turning a singleton settings row into a growing JSON configuration store.

## 8. Student vs Family Financial Ownership

### CURRENT FACT

The schema has `Parents`, `ParentStudents`, `Students`, `FeeInvoices`, and `FeePayments`. Invoices and payments have `studentId`; there is no family billing account, family invoice, family receivable, or family-level payment allocation entity.

Sibling discount evaluation uses parent-child links to identify siblings and posts a student invoice credit adjustment. Parent finance overview aggregates child invoices for display, but the underlying records remain student-scoped.

### RECOMMENDATION

Use student ownership as the source of truth. Treat family aggregation as a read and convenience layer:

- parents can review all linked children;
- parents can select multiple child invoices in an existing checkout flow;
- each resulting financial obligation and payment remains attributable to its student/invoice;
- sibling discounts remain invoice adjustments with auditable calculation metadata.

### RESOLVED RISK

The sibling discount service previously referenced a `siblingDiscountPolicy` setting that was absent from the inspected Prisma schema. The additive migration `20260929150000_add_sibling_discount_policy` now declares the nullable JSON policy field and the generated Prisma Client exposes it. This schema alignment is outside the Payment Plan model and does not change plan ownership or invoice semantics.

## 9. Existing Payment Plan/Installment Capabilities

### CURRENT FACT

There is no first-class payment-plan model or route found. Existing capabilities are:

- `FeeStructures.installments` sets a count from 1 to 24;
- invoice generation creates equally distributed installments over the invoice issue-to-due-date span;
- terms can create separate invoices per term;
- unpaid schedules can be regenerated;
- a pending installment due date can be moved;
- pending installments can be split or merged;
- payments can allocate against installments;
- parent/student views can read installment rows;
- admin UI exposes these controls inside the broad fees workspace rather than a plan workspace.

### CURRENT FACT

The current model does not store explicit installment labels, a plan name, a first-due-date rule, a frequency, a per-installment percentage, grace days, plan assignment actor, or plan change history. It stores the materialized schedule only.

### RECOMMENDATION

Reuse materialized `FeeInstallments` for operational collection. Add plan metadata only if needed for configuration, audit, display, or safe schedule regeneration; do not duplicate installment balances in a new plan table.

## 10. Gap Analysis

| Gap | Evidence | Impact |
| --- | --- | --- |
| No first-class plan definition | No `PaymentPlan` model or endpoint found | Administrators configure installment count inside a general fee-structure form |
| No clear default plan | No school/year default plan field found | Staff must select or infer a structure manually |
| Weak schedule semantics | Installment count is the main rule; dates are interpolated | Common monthly/termly choices are not explicit or easy to explain |
| Invoice source context is incomplete | Invoice academic year/term are nullable; no invoice items | Reporting and plan history need careful compatibility rules |
| No plan assignment/history | No plan assignment or change record found | It is difficult to explain why a student has a schedule |
| Plan and fee amount are coupled | `FeeStructures` stores amount and installment count together | Reusing a schedule across fee packages is awkward |
| Parent view is child-centric | Parent overview aggregates children but no family billing record | Family convenience exists, consolidated ownership does not |
| Partial payment exists but policy is implicit | Payment and allocation logic support partial amounts | Product rules for partial/missed installments are not stated in one place |
| Discounts/waivers are adjustments | No dedicated waiver or plan-discount model | Plan UX must preserve adjustment and ledger semantics |
| Historical report filters need care | Some reports filter students by current summary placement | A plan feature must not introduce new historical inference |
| Finance readiness varies by mode | `BillingOnly` and `FullAccounting` boundaries exist | Plan activation must not claim accounting readiness prematurely |
| Potential sibling-policy schema drift | Service reference not found in Prisma schema/migrations | Discount/default-plan behavior may fail at runtime or drift from schema |

## 11. Proposed Simplified Business Model

### RECOMMENDATION

Use three conceptual layers:

1. **Fee package** — what is being charged: tuition, transport, activity, cafeteria, or another fee type, with amount, scope, and academic-year context.
2. **Payment plan** — how that package is scheduled: full payment or a small approved installment pattern with explicit dates/periods.
3. **Student invoice** — the financial obligation generated for one student. Its installments are the collectible schedule.

For the smallest safe implementation, a plan should be a reusable template attached to an academic year and optionally linked to an eligible fee structure. The plan should not own money, payments, balances, or ledger postings.

Recommended initial plan types:

- Full payment.
- Two installments.
- Three installments.
- Monthly schedule up to a school-approved maximum.

The UI should present friendly names and due dates; the backend should persist explicit schedule values before materializing invoice installments.

### SHOULD NOT CHANGE

- Do not replace `FeeInvoices` with a family invoice.
- Do not make wallet balance automatically settle invoices.
- Do not make payment plans recurring gateway subscriptions.
- Do not create a second ledger or a plan-level balance calculation.
- Do not silently alter existing invoices when a plan is edited.

## 12. Proposed Payment Plan Lifecycle

### RECOMMENDATION

Recommended states for a reusable plan:

`Draft -> Active -> Archived`.

Rules:

- Draft plans can be edited and tested.
- Active plans can be selected for new billing operations.
- Archived plans cannot be selected for new invoices but remain readable for historical context.
- A plan cannot be deleted after it has generated an invoice; archive it instead.
- Editing an active plan must create a new version or be blocked if it would change already-used schedule semantics.
- Existing invoice installments are immutable in meaning after payment starts; existing controlled installment operations remain the only allowed schedule corrections.

Recommended assignment states, if a separate assignment record is approved:

`Selected -> Materialized -> Superseded`.

An assignment should point to the generated invoice(s) and preserve the selected plan/version. It should not become a second balance source.

### PRODUCT DECISION REQUIRED

Choose between:

- **Template-only:** store plan metadata on the fee structure/invoice generation context and materialize installments; simplest initial release.
- **Audited assignment:** add a plan assignment/version record for per-student selection and change history; better for negotiated plans but more scope.

Recommendation: start template-only unless finance/legal requirements require a durable student agreement.

## 13. Recommended Configuration Location

### CURRENT FACT

SchoolSettings is school-wide and singleton; FeeStructures already support optional academic year and grade/class scope; AcademicYears are school-owned.

### RECOMMENDATION

Use a dedicated finance-domain plan configuration scoped to:

- `schoolId`;
- `academicYearId`;
- a stable plan code/name and Arabic name;
- schedule rules or explicit schedule rows;
- active/archive lifecycle;
- optional eligible fee structure/scope;
- server-resolved currency context.

Keep only global defaults such as the default number of installments or reminder policy in SchoolSettings if the product later proves they are truly school-wide. Do not store a full plan collection in `setupProgress` or a settings JSON blob.

## 14. Recommended Data Ownership

### RECOMMENDATION

| Data | Owner |
| --- | --- |
| Plan template and version | Finance domain, school + academic year |
| Fee amount/package | Existing `FeeStructures` or a future fee-package refinement |
| Student charge | Existing `FeeInvoices` |
| Collection schedule | Existing `FeeInstallments` after materialization |
| Payment receipt | Existing `FeePayments` |
| Allocation | Existing `FeePaymentAllocations` |
| Discount/waiver/adjustment | Existing `FeeAdjustments` with audit metadata |
| Reversal/refund | Existing `FeePaymentReversals` and ledger reversal boundary |
| Family aggregation | Parent finance read models; not financial ownership |
| Accounting projection | Existing ledger service |

## 15. Accountant Workflow

### RECOMMENDATION

The common workflow should be:

1. Open Finance > Payment Plans for the selected academic year.
2. Choose a simple template or create one from a small form.
3. Enter the fee package/amount context and choose full, termly, or monthly schedule.
4. Review calculated installment amounts and dates in Arabic or English.
5. Mark the plan active.
6. Generate invoices for an eligible grade/class/cohort.
7. Preview the number of students, gross amount, discounts/waivers, and resulting schedule.
8. Confirm once; the backend uses the existing generation idempotency boundary.
9. Monitor overdue installments and collect payments from the existing finance workspace.

The review should show school, academic year, currency, fee package, due dates, number of students, and what happens to existing invoices. Advanced actions such as split, merge, reallocate, reverse, and reopen remain secondary accountant tools.

## 16. Parent/Family Workflow

### RECOMMENDATION

Parents should see:

- each child’s current outstanding invoice(s);
- the selected schedule and installment due dates;
- amount paid, remaining balance, and overdue state;
- a clear “pay now” action for one or multiple eligible child invoices;
- receipt/payment history.

The parent should not edit a plan, change due dates, apply a waiver, or select an accounting currency. Payment selection remains subject to linked-child authorization and server-side invoice validation.

If a family has several children, the overview may aggregate totals for convenience, but each row should retain the child name and invoice identity so the payment result is auditable.

## 17. Edge Cases

### RECOMMENDATION

| Case | Recommended rule |
| --- | --- |
| Late joiner | Assign an active plan version and generate only the valid charge/schedule for the student; do not backdate payments automatically |
| Withdrawal | Stop future ungenerated charges; existing invoice cancellation/refund/adjustment follows finance permissions and audit policy |
| Transfer between grades/classes | Do not silently rewrite existing invoices; decide whether future ungenerated charges follow the new placement |
| Plan change before payment | Permit replacement or regeneration only through an explicit command with audit reason |
| Plan change after payment | Preserve paid installments; reschedule only the unpaid balance, with a new version/history and no destructive rewrite |
| Partial payment | Accept according to existing payment rules; allocate to selected installments and show remaining balance clearly |
| Missed/overdue installment | Mark overdue from server date/recalculation; do not add penalty unless a separate approved fee/penalty rule exists |
| Full payment | One installment or no schedule UI detail beyond the due date; still use the normal invoice/payment records |
| Discount/scholarship/waiver | Apply as a credit adjustment with reason and audit metadata; do not alter the plan count silently |
| Refund/reversal | Keep original payment and use existing reversal path; recalculate installment and invoice state transactionally |
| Multiple terms | Either generate term invoices from an academic-year plan or reject mixing term and annual semantics in one request |
| Currency change | Use server-resolved school currency; reject new incompatible operations after financial activation |
| Archived plan | Existing invoices remain readable; archived plan cannot be selected for new generation |
| Duplicate retry | Use scoped idempotency and generation keys; repeated confirmation must return existing work |

## 18. Finance/Ledger Impact

### CURRENT FACT

Invoice generation can create invoice journals when the finance mode and account mappings permit it. Payments, adjustments, reversals, wallet transactions, and partner settlement paths have established ledger boundaries and currency rules. Billing-only mode remains possible for schools not ready for full accounting.

### RECOMMENDATION

Plan creation and activation should have no ledger posting. Plan-driven invoice generation should call the current invoice-generation path, which remains responsible for:

- school currency resolution;
- financial-period/date checks;
- invoice idempotency;
- ledger posting or explicit billing-only behavior;
- transaction rollback on fail-closed accounting requirements.

Plan changes after an invoice is paid must never rewrite posted journal meaning. Any financial difference must be represented by the existing adjustment, cancellation, reversal, or new invoice policy.

## 19. Authorization/Security Impact

### CURRENT FACT

Finance endpoints are school-scoped and role-gated. Admin/accountant/manager operations are distinct from parent/student audience routes. Parent actions verify `ParentStudents` linkage and school scope.

### RECOMMENDATION

Add plan permissions only if existing finance permissions cannot express the boundary. A minimal policy is:

- view plans: existing finance view roles;
- create/update/activate/archive plans: existing finance control roles;
- generate invoices from plans: existing invoice-generation/control roles;
- parent/student: read their own financial schedule only;
- platform/company users: explicit validated school scope, never client-only `schoolId`.

Every plan query and every plan-driven generation command must include the effective school and academic year. The server must validate that fee structures, terms, grades, classes, students, and plan belong to that school.

## 20. Localization Impact

### RECOMMENDATION

Plans should store Arabic and English display names where the domain already supports bilingual labels. Dates and amounts must be formatted by locale and the API-provided currency. The schedule should be comprehensible in RTL and LTR without relying on field order.

Required UI states include:

- no plans configured;
- plan draft;
- active/archived;
- schedule preview;
- duplicate generation/idempotent retry;
- plan conflict with already-paid installments;
- missing academic year or currency;
- forbidden/tenant mismatch.

Avoid exposing database terms such as `FeeStructure`, `generationKey`, or `PaymentIntent` to school staff.

## 21. Reporting Impact

### CURRENT FACT

Finance reports aggregate invoices, payments, reversals, adjustments, overdue balances, aging, and payment methods. They accept academic-year and grade/class filters; some grade/class filtering is derived through current student summary placement before invoice aggregation.

### RECOMMENDATION

Plan-aware reporting should initially be a grouping/filtering dimension, not a new total source. Reports should be able to show:

- plan name/version;
- invoices generated;
- scheduled amount;
- collected amount;
- outstanding amount;
- overdue installments;
- number of students using the plan;
- currency and academic-year context.

Historical reports must group by the plan/version recorded at invoice generation, not infer a past plan from today’s active configuration. If plan identity is not stored on invoice or a durable assignment record, historical plan reporting will be limited and should be declared so.

## 22. Migration / Backward Compatibility Considerations

### CURRENT FACT

Existing fee structures, invoices, installments, payments, adjustments, and reversals must be preserved. There are also legacy `StudentFees` and `OnlinePayments` models that should not be silently merged into the newer finance path.

### RECOMMENDATION

Use an additive migration only:

1. Add plan/configuration tables or fields after product decisions are approved.
2. Leave existing invoices and installment rows unchanged.
3. Treat existing structures as legacy/default-compatible schedules only when their academic-year, scope, amount, currency, and installment count are unambiguous.
4. Do not fabricate plan history for old invoices. At most, expose “legacy schedule” in reporting.
5. Add a dry-run classifier before any optional backfill.
6. Preserve API compatibility for existing structure/invoice/payment endpoints by delegating new UI flows to the same finance service.
7. Keep old `StudentFees`/`OnlinePayments` out of the new plan path until their ownership and migration status are separately decided.

## 23. Risks

1. **Plan/fee coupling:** Using `FeeStructures.installments` alone makes it difficult to reuse one schedule across several fee packages.
2. **Historical ambiguity:** Without invoice-level plan/version identity, future reports cannot reliably explain old schedule choices.
3. **Schedule mutation:** Regenerating, splitting, merging, or moving installments after payment can create disputes unless the command is explicit and audited.
4. **Accounting mode mismatch:** A plan UI could appear active while the school is only billing-ready, not full-accounting-ready.
5. **Currency drift:** Existing documentation and seed data have contained currency inconsistencies; new plan operations must use the current resolver and never hardcode a currency.
6. **Family assumptions:** Parent aggregation may be mistaken for family financial ownership.
7. **Schema drift:** The sibling policy service references a setting not present in the inspected schema/migrations.
8. **Report placement inference:** Current summary placement fields are not a safe historical source for plan reporting.
9. **Duplicate generation:** Any new plan workflow must preserve scoped idempotency and generation uniqueness.
10. **Overengineering:** A recurring billing engine, flexible rule language, or family ledger would significantly increase risk without supporting the common school workflow.

## 24. Open Product Decisions

The following decisions must be made before implementation:

1. Is a plan a reusable template only, or a student-specific agreement?
2. Must every new plan be academic-year-scoped? Recommendation: yes.
3. Does a plan attach to one fee structure or may it contain several fee components? Recommendation for first release: one structure/package at a time.
4. Are full payment and installments two plan types or one plan with a count? Recommendation: expose two concepts in UX, normalize to a schedule internally.
5. Is there one default plan per school/year or one default per fee structure/scope? Recommendation: one default per eligible fee package/scope.
6. Is ownership always student-level? Recommendation: yes, with family aggregation only.
7. Can staff customize due dates per student? Recommendation: only as a controlled schedule-change command.
8. Can a paid plan be changed? Recommendation: only the unpaid balance, with audit history.
9. Are partial payments allowed? Existing system supports them; product should confirm allocation and minimum-payment messaging.
10. What is the overdue policy? Existing overdue recalculation is available; penalties require a separate decision.
11. Which payment methods are available to parents versus accountants?
12. Is currency always the school currency? Current architecture says yes for new financial operations.
13. Are discounts and waivers plan-independent adjustments? Recommendation: yes.
14. Are refunds handled only as payment reversals? Recommendation: preserve existing reversal boundary first.
15. Should plan reporting be required for historical invoices? If yes, durable plan/version identity is required.
16. What approval/audit level is required for plan activation and plan changes?

## Required decision table

| Question | Current State | Proposed Direction | Decision Required |
| --- | --- | --- | --- |
| Where do plans live? | No first-class plan model; schedule is mainly `FeeStructures.installments` plus materialized installments | Dedicated finance-domain plan configuration, not `SchoolSettings` JSON | Approve dedicated plan configuration |
| Academic-year scope | Fee structures/invoices may have nullable academic year | Require academic year for new plan-driven billing | Confirm mandatory scope |
| Full payment | Represented by one installment or a direct invoice | Present as an explicit “full payment” option, normalize to one schedule row | Confirm UX wording |
| Installments | Count 1–24; dates interpolated across invoice range | Explicit approved schedule patterns and dates | Choose supported patterns |
| Default plan | No explicit default found | Default per fee package/scope and academic year | Approve default ownership |
| Student/family ownership | Invoices/payments belong to student; parent overview aggregates | Keep student ownership; family is convenience/read layer | Confirm no family receivable |
| Due dates | Invoice due date plus generated installment dates; manual move exists | Plan produces explicit due dates; changes are controlled | Define date flexibility |
| Plan change after payments | Existing operations protect paid rows unevenly by command | Preserve paid history; reschedule unpaid balance only | Approve change policy |
| Partial payment | Supported by payment and allocation logic | Keep supported; explain allocation and remaining balance | Confirm minimum/auto-allocation policy |
| Overdue | Recalculation marks invoice/installment state from dates | Keep server-driven overdue state; no implicit penalty | Decide penalty policy separately |
| Payment methods | Cash, Card, Online, BankTransfer for admin; audience is narrower | Keep methods on payments, not plans | Decide if plan-level restrictions are needed |
| Currency | Server resolves school currency; historical rows may differ | Plan and new invoices use school currency; no conversion | Confirm single-currency policy |
| Discounts/waivers | Credit adjustments, sibling discount metadata, waiver action | Keep as existing adjustment boundary | Confirm approval workflow |
| Refunds | Payment reversals preserve original payment | Keep existing reversal path | Confirm terminology and approval |
| Reporting | Invoice/payment/aging reports; no plan dimension | Add plan/version as grouping only after identity is stored | Decide historical reporting requirement |

## 25. Recommended Implementation Phases

### Phase D.1 — Product contract and readiness

1. Approve the decisions above.
2. Confirm finance mode/currency/readiness behavior for plan-driven billing.
3. Resolve or explicitly defer the sibling-policy schema drift.
4. Define the minimum operational plan contract and supported schedule patterns.

### Phase D.2 — Backend plan configuration

1. Add an additive, school- and academic-year-scoped plan model/version.
2. Add tenant-safe CRUD and activate/archive commands.
3. Validate fee structure, academic year, scope, currency, schedule dates, and duplicates.
4. Add idempotent plan-driven invoice generation that delegates to the existing finance path.
5. Store enough plan/version identity for future read/reporting without duplicating balances.

### Phase D.3 — Accountant workspace

1. Add a focused plan configuration view inside the existing finance area.
2. Add preview-before-generation and actionable readiness/errors.
3. Keep advanced installment correction tools in their existing location.
4. Add focused authorization, tenant, validation, duplicate, and retry tests.

### Phase D.4 — Parent/student schedule presentation

1. Show plan/schedule context in existing audience finance and Student 360 surfaces.
2. Preserve current payment-intent and ownership checks.
3. Add Arabic/English, RTL/LTR, loading, empty, partial, and error states.
4. Do not add plan editing for parents.

### Phase D.5 — Reporting and operational closure

1. Add plan-aware grouping only where durable identity exists.
2. Test academic-year, currency, tenant, and historical behavior.
3. Verify billing-only and full-accounting modes.
4. Run focused tests, TypeScript/lint, backend build, frontend build, and browser smoke flows.

## Recommended Business Model

A school first defines what it charges, such as annual tuition or transport, for a particular academic year and student group. It then chooses how families may pay that charge: all at once, by term, or in a small number of scheduled installments. The system creates the student’s invoice and the installment dates from that choice. Each payment reduces that student’s invoice and is recorded with its receipt and method. Parents can see and pay for all of their linked children, but the financial records remain owned by each child. Discounts, waivers, corrections, refunds, currency, and accounting continue through the existing audited finance boundaries.

This model is intentionally simple: one school-approved schedule layer over the existing student billing system, with no recurring subscription engine and no parallel family ledger.

## Files inspected

### Backend and schema

- `nestjs-school-api-v1/prisma/schema.prisma`
- `nestjs-school-api-v1/src/modules/operations/fees-finance/fees-finance.controller.ts`
- `nestjs-school-api-v1/src/modules/operations/fees-finance/fees-finance.service.ts`
- `nestjs-school-api-v1/src/modules/operations/fees-finance/dto/fees-finance.dto.ts`
- `nestjs-school-api-v1/src/modules/operations/fees-finance/entities/fees-finance.entity.ts`
- `nestjs-school-api-v1/src/modules/operations/fees-finance/services/sibling-policy.service.ts`
- `nestjs-school-api-v1/src/modules/operations/fees-finance/services/digital-tuition-checkout.service.ts`
- `nestjs-school-api-v1/src/modules/operations/finance-reports/finance-reports.service.ts`
- `nestjs-school-api-v1/src/modules/operations/ledger/ledger.service.ts`
- `nestjs-school-api-v1/src/modules/platform/school-setup/school-setup.service.ts`
- `nestjs-school-api-v1/src/modules/people/parents/parent-dashboard.controller.ts`
- `nestjs-school-api-v1/src/modules/people/parents/services/family-intelligence.service.ts`
- `nestjs-school-api-v1/prisma/seed/egypt/finance.seed.ts`

### Frontend

- `school-dashboard/src/features/fees-finance/components/FeesFinancePage.tsx`
- `school-dashboard/src/features/fees-finance/components/AudienceFinanceDetails.tsx`
- `school-dashboard/src/features/fees-finance/components/ParentFinanceOverviewView.tsx`
- `school-dashboard/src/features/finance-reports/components/FinanceOverviewReportsPage.tsx`
- `school-dashboard/src/features/students/components/student-360/tabs/FeesAccountTab.tsx`
- `school-dashboard/src/types/fees-finance.ts`
- `school-dashboard/src/types/finance-surfaces.ts`
- `school-dashboard/src/lib/api/fees-finance.ts`
- `school-dashboard/src/lib/api/hooks/use-fees-finance.ts`
- finance-related admin, parent, student, wallet, and report routes under `src/app/[locale]`.

### Existing documentation

- `docs/audits/finance-accounting-current-state.md`
- `docs/product/finance-accounting-business-model.md`
- `docs/business-flows/student-billing-lifecycle.md`
- `docs/business-flows/payment-waiver-adjustment-reversal.md`
- `docs/business-flows/finance-operations.md`
- `docs/business-flows/finance-setup-and-readiness.md`
- `docs/architecture/finance-accounting-data-flow.md`
- `docs/architecture/finance-ledger-posting.md`
- `docs/architecture/finance-currency-authority.md`
- `docs/architecture/currency-ownership.md`
- `docs/architecture/currency-activation-and-locking.md`
- `docs/architecture/currency-display-and-reporting.md`
- `docs/decisions/finance-mode-and-ledger-readiness.md`
- `docs/product/finance-accounting-workspace.md`
- `docs/product/finance-accounting-system.md`
- `docs/testing/finance-accounting-verification.md`

## Reusable pieces

- Existing fee structure and invoice-generation service.
- Existing installment materialization and allocation logic.
- Existing scoped idempotency and generation-key behavior.
- Existing finance authorization and tenant resolution.
- Existing school currency resolver and financial-mode readiness checks.
- Existing adjustment, waiver, reversal, day-close, report, and ledger boundaries.
- Existing parent-child authorization and multi-invoice payment-intent flow.
- Existing Arabic/English finance and dashboard component patterns.

## Missing pieces

- A first-class plan definition/version contract.
- Explicit schedule rules beyond installment count and interpolated dates.
- Plan activation/archive lifecycle and audit history.
- A plan-aware accountant UI and preview flow.
- Durable plan identity if historical plan reporting is required.
- Product rules for changing plans after payments, penalties, approvals, and family display terminology.

## Exact recommended next implementation phase

**Phase D.1 — Payment Plan Contract and Additive Backend Foundation.**

Before frontend work, approve the decision table, resolve the sibling-policy schema drift, then implement only the academic-year-scoped plan definition/version, lifecycle validation, tenant-safe CRUD, and an idempotent adapter that delegates plan-driven invoice generation to `FeesFinanceService`. Do not change existing invoice/payment semantics or build family-level financial ownership in that phase.

## Phase D.1 implementation note

The additive contract is now implemented in the backend and dashboard. The sibling-policy schema drift was verified and intentionally left outside this phase. See [payment-plan-configuration](../architecture/payment-plan-configuration.md), [the business flow](../business-flows/payment-plan-configuration.md), and [verification results](payment-plan-implementation-verification.md).
