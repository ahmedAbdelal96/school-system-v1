# Architecture Decision Record (ADR): Automated Sibling Discount Engine

**ADR Number:** ADR-20260927-004  
**Status:** Approved  
**Date:** 2026-09-27  
**Decision Makers:** Chief Architect, Finance Domain Lead, Principal Engineer  
**Related Modules:** `fees-finance`, `ledger`, `parents`, `students`  

---

## 1. Decision Summary

> **Decision:** We implement the Sibling Discount Engine as an automated, policy-driven evaluation service that computes tiered discounts dynamically based on live guardian-student relationship graphs (`ParentStudents`), persisting discounts strictly as double-entry `Credit` adjustments (`FeeAdjustments`) linked to `FeeInvoices` with journal postings to the general ledger (`DISCOUNTS_WAIVERS` vs `STUDENT_RECEIVABLE`).

---

## 2. Context & Problem Statement

Private and international K-12 schools rely on tiered sibling discounts to drive multi-child family enrollment. However, manual calculation of discounts produces:
1. **Financial Inaccuracies:** Human miscalculations of birth-order ranking or missing discounts during invoice generation.
2. **Audit Failures:** Manual alterations of invoice gross totals without balanced accounting journals.
3. **Operational Drag:** Dozens of hours spent by finance officers manually creating credit notes each semester.

The platform requires an engine that is:
- **Configurable:** Tiers, ranking criteria (Age vs Admission Date), and eligible fee types must be tenant-configurable.
- **Relational & Dynamic:** Siblings must be resolved automatically from the multi-tenant `ParentStudents` link table.
- **Accounting Compliant:** Must preserve immutable gross invoice amounts and post balanced adjustments to the general ledger.

---

## 3. Alternatives Considered

### Alternative 1: Hardcoded Discount Columns on Fee Structure
- **Description:** Store hardcoded sibling percentages directly on `FeeStructures` (e.g. `sibling2Discount`, `sibling3Discount`).
- **Pros:** Simple schema.
- **Cons:** Inflexible; does not support 4th+ child tiers, custom fee-type filtering, or school-wide policy changes without updating dozens of fee structure rows.

### Alternative 2: Direct Gross Invoice Reduction during Generation
- **Description:** Subtract the sibling discount directly from `FeeInvoice.totalAmount` at creation time.
- **Pros:** No adjustment records required.
- **Cons:** Severe violation of double-entry accounting laws. The school loses visibility into gross billable tuition vs. granted discounts, destroying revenue reconciliation reports.

### Alternative 3: Policy-Driven Evaluation Engine with Credit Adjustments (Selected)
- **Description:** Encapsulate sibling discount evaluation in `SiblingPolicyService`, store tenant policy in `SchoolSettings.siblingDiscountPolicy`, evaluate discounts at invoice generation, and post transparent `FeeAdjustments` (`type: 'Credit'`) with automated ledger journals.
- **Pros:** Complete auditability, dynamic ranking, zero destructive modifications, 100% compliance with Finance Constitution.
- **Cons:** Requires a transaction during batch generation to create both invoice and adjustment records.

---

## 4. Why We Chose This Solution (Decision Rationale)

1. **Double-Entry Ledger Integrity:** Preserving the gross invoice amount and posting a separate `Credit` adjustment ensures that financial statements accurately show gross tuition receivables and discount expenses.
2. **Multi-Tenant Agility:** Storing policy configuration per school tenant allows each school to define its own ranking basis (by student age or by admission date) and customize unlimited tiers.
3. **Idempotency & Safety:** Sibling evaluations are computed within the generation transaction with unique generation fingerprint hashing, preventing duplicate discounts during batch regenerations.
4. **Instant Dry-Run Simulations:** Finance teams can run simulations across student cohorts to project total discount expenditure before committing invoices.

---

## 5. Consequences & Trade-offs

- **Positive:**
  - 100% automated sibling discount calculation.
  - Zero manual calculation overhead for finance staff.
  - Transparent invoice breakdowns for parents showing gross tuition, sibling discount, and net balance.
  - Complete general ledger audit trail.
- **Negative / Operational Considerations:**
  - Families must have their students linked to the same primary guardian record (`ParentStudents`) to qualify.

---

## 6. Compliance Verification

- **Multi-Tenant Scoping:** Enforced via `schoolId` on all queries.
- **Role Permission Scoping:** Configuration restricted to `FINANCE_CONTROL_ROLES`.
- **Unit Tests:** Verified in `sibling-policy.service.spec.ts`.
