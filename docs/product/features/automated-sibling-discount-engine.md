# Feature Specification: Automated Sibling Discount Engine

**Feature Identifier:** FEAT-FIN-003  
**Target Milestone:** Q1-M1 (FinTech & Billing Acceleration)  
**Feature Owner:** Senior Product Architect & Financial Systems Lead  
**Related Modules:** `fees-finance`, `ledger`, `parents`, `students`  
**Status:** In Progress / Ready for Final Verification  

---

## 1. Business Problem & Motivation

### 1.1 User Story (Mandatory — Constitution Article 19)
- **As a** School Owner / Chief Accountant / Finance Manager  
- **I want** the system to automatically detect eligible sibling families and apply configured discount rules during billing generation  
- **So that** tuition pricing becomes consistent, automated, transparent, and financially auditable without manual calculation errors.

### 1.2 Business Context & Current Pain Points
In K-12 private and international schools, sibling discounts are a fundamental commercial pricing strategy:
- **Manual Computation Overhead:** Accountants manually audit family trees, calculate tiered discount percentages, and type manual credit notes for hundreds of families every semester.
- **Human Error & Inconsistency:** Different staff apply inconsistent percentages, forget discounts, or duplicate discounts across multiple invoice terms.
- **Disputes & Reconciliation Delays:** Parents receive inconsistent invoices, leading to fee disputes and delayed tuition collection.
- **Audit Deficiencies:** Unstructured manual discounts violate double-entry accounting laws and complicate year-end financial reporting.

---

## 2. Change Impact Analysis (Mandatory — Constitution Article 21)

| Dimension | Impact Assessment & Strategy |
| :--- | :--- |
| **Affected Backend Modules** | `src/modules/operations/fees-finance/` (`SiblingPolicyService`, `FeesFinanceService`, `FeesFinanceController`).<br>`src/modules/operations/ledger/` (Double-entry journal postings to `DISCOUNTS_WAIVERS` and `STUDENT_RECEIVABLE`).<br>`src/modules/people/parents/` (`ParentStudents` relationship graph). |
| **Database Impact** | Configurable policy JSON schema attached to `SchoolSettings.siblingDiscountPolicy` (with tenant scoping) and credit records in `FeeAdjustments` linked to `FeeInvoices`. Zero destructive alterations. |
| **API Impact** | `GET /fees-finance/sibling-policy` (Retrieve school policy).<br>`PUT /fees-finance/sibling-policy` (Update rules & tiers).<br>`POST /fees-finance/sibling-policy/preview` (Cohort simulation dry-run).<br>`POST /fees-finance/invoices/generate` (Enforce `applySiblingDiscounts` flag). |
| **Frontend Impact** | Upgrades `SiblingPolicyCard.tsx` and `SiblingDiscountPreviewModal.tsx` to use canonical Dashboard Component Foundation primitives (`KpiCard`, `ActionToolbar`, `DataTableWidget`, `IntelligenceCard`). |
| **Security Impact** | Restricted to `FINANCE_CONTROL_ROLES` (`Admin`, `Superadmin`, `Accountant`, `Manager`). Strict `schoolId` multi-tenant isolation. Financial values masked for non-finance roles. |
| **Migration Impact** | 100% backward-compatible. Additive policy configurations with fallback to `DEFAULT_SIBLING_POLICY`. |

---

## 3. Business Rules Engine Specification

### 3.1 Policy Configuration Model
Rules are completely dynamic and configurable per school tenant:
- **Ranking Basis:**
  - `AGE`: Oldest child ranks first (Child #1: Oldest, Child #2: Second Oldest, etc.).
  - `ADMISSION_DATE`: First enrolled child ranks first.
- **Applicable Fee Types:** Array of qualifying fee types (e.g. `['Tuition', 'Academic', 'Annual']`). Other fee types (bus, uniform, cafeteria) are strictly excluded from sibling discounts.
- **Tier Configuration:**
  - `Rank 1` (1st child): 0% discount (pays 100%)
  - `Rank 2` (2nd child): 10% discount (pays 90%)
  - `Rank 3` (3rd child): 20% discount (pays 80%)
  - `Rank 4+` (4th+ child): 25% discount (pays 75%)
  - Optional `maxDiscountAmount` per tier (currency cap).

### 3.2 Evaluation Flow & Invariants
```text
[Input: studentId, grossAmount, feeType]
                │
                ▼
  [Is Sibling Policy Enabled?] ─── No ───► [Return: Eligible=false, Discount=0]
                │ Yes
                ▼
  [Is Fee Type Eligible?] ─────── No ───► [Return: Eligible=false, Discount=0]
                │ Yes
                ▼
  [Find Primary Parent Link] ──── None ──► [Return: Eligible=false, Discount=0]
                │ Found
                ▼
  [Query Active Enrolled Siblings in School]
                │
                ▼
  [Count > 1 Active Siblings?] ── No ───► [Return: Eligible=false, Discount=0]
                │ Yes
                ▼
  [Sort Siblings by Ranking Basis (Age or Admission)]
                │
                ▼
  [Resolve Student Rank # & Matching Tier]
                │
                ▼
  [Compute Discount Amount (Cap with maxDiscountAmount if set)]
                │
                ▼
  [Return Evaluation Result { studentId, rank, percent, discountAmount, netAmount }]
```

---

## 4. Double-Entry Accounting & Ledger Integrity

In strict accordance with the Smart School Constitution (Articles 9 & 10):
1. **Never directly mutate invoice gross amount:** `FeeInvoice.totalAmount` retains original structure gross value.
2. **Adjustment Creation:** Sibling discounts create an immutable `FeeAdjustment` record:
   - `type`: `Credit`
   - `amount`: Calculated sibling discount value
   - `reason`: `SIBLING_DISCOUNT - X% (Child #N)`
   - `auditMeta`: Captures sibling rank, familyParentId, active sibling IDs, and applying user.
3. **Double-Entry Journal Posting:**
   - **Debit:** `DISCOUNTS_WAIVERS` (Expense Account)
   - **Credit:** `STUDENT_RECEIVABLE` (Asset Account)

---

## 5. Acceptance Criteria

- [x] **Configurable Policy:** Admin can enable/disable policy, switch ranking basis (Age vs Admission Date), configure qualifying fee types, and customize discount tiers.
- [x] **Dry-Run Simulation:** Admin can preview discounts across the entire student body or by class before generating invoices.
- [x] **Automated Batch Invoicing:** When generating fee invoices, sibling discounts are computed on the fly and posted as credit adjustments.
- [x] **Idempotency Protection:** Re-running invoice generation does not duplicate sibling adjustments or ledger journals.
- [x] **Inactive Sibling Handling:** Withdrawn, graduated, or deleted students are excluded from active sibling count.
- [x] **Multi-Tenant Isolation:** Sibling links and discount rules cannot cross `schoolId` boundaries.
- [x] **Transparent Invoicing:** Parent and accountant views display gross fee, sibling discount deduction, and net balance.

---

## 6. Testing & Quality Assurance Plan

### 6.1 Backend Automated Unit Tests
- `sibling-policy.service.spec.ts`:
  1. 2 active siblings apply correct rank 2 discount (e.g. 10%).
  2. 3 active siblings apply correct rank 3 discount (e.g. 20%).
  3. Inactive/deleted siblings are excluded from count.
  4. Cross-school isolation (students with same parent in different schools cannot combine).
  5. Fee type eligibility filter (non-tuition fees receive 0 discount).
  6. Maximum discount amount cap enforcement.
  7. Batch preview grouping by family.

### 6.2 Frontend Quality Gates
- `npx tsc --noEmit` &mdash; 0 type errors.
- `npm run check:i18n` &mdash; 100% Arabic (RTL) and English (LTR) valid keys.
- `npm run check:nav` &mdash; Verified route navigation.
