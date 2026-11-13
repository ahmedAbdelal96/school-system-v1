# Feature Specification: Automated Sibling Policy Rules Engine

**Status:** Approved  
**Target Milestone:** Q1-M1 (FinTech & Billing Acceleration)  
**Feature Owner:** Senior Product Architect & Financial Systems Engineer  
**Related Epic:** FinTech Core & Tuition Automation  

---

## 1. Business Problem & Motivation

### 1.1 User Story Framing (Mandatory — Constitution Article 19)
- **As a** School Finance Director / Chief Accountant  
- **I want** an automated, policy-driven rules engine that dynamically identifies sibling relationships and applies tiered tuition discounts during invoice generation  
- **So that** our billing process is 100% error-free, sibling discount disputes are eliminated, accountants save dozens of manual calculation hours each semester, and every discount is backed by an immutable double-entry ledger audit trail.

### 1.2 The Real School Problem
In K-12 private and international schools, sibling discounts are a primary enrollment incentive (e.g. 1st child: 0% discount, 2nd child: 10% discount, 3rd+ child: 20% discount). However, managing this manually introduces severe operational and financial risks:
- **Billing Leakage & Over-Discounts:** Manual spreadsheet tracking leads to discounts applied to non-qualifying fee categories (such as bus transport, cafeteria, or uniform fees) or discounts applied to graduated/withdrawn older siblings.
- **Massive Administrative Overhead:** Finance teams spend weeks at the start of each term manually reviewing family files, calculating percentages by hand, and typing manual invoice adjustments for hundreds of families.
- **Audit & Compliance Failures:** Manual discount overrides lack structured audit logs, creating compliance risks and reconciliations discrepancies between billing records and general ledger accounts (`DISCOUNTS_WAIVERS` vs `STUDENT_RECEIVABLE`).
- **Parent Frustration:** Incorrect sibling ordering on invoices causes billing disputes, delayed tuition payments, and high reception desk traffic during fee collection weeks.

### 1.3 Target Users & Personas
- **Primary Persona:** School Accountant / Finance Officer (configures sibling policies, runs dry-run simulations, and executes batch fee billing).
- **Secondary Persona:** Parent / Guardian (views transparent gross-to-net invoice breakdown with sibling discount line items and discount rank explanation).
- **Tertiary Persona:** School Owner / Executive (monitors total discount expenditure and net tuition realization via financial dashboards).

### 1.4 Business & Product Value
- **Operational Velocity:** Reduces sibling discount billing calculation time from **3 days** of manual effort to **under 5 seconds** of automated batch execution.
- **Revenue Protection:** Eliminates billing leakage by strictly enforcing eligibility criteria (active status, qualifying fee types only, age/admission ranking).
- **Ledger Compliance:** Enforces double-entry journal postings to the `DISCOUNTS_WAIVERS` expense account without mutating historic balances.

---

## 2. Change Impact Analysis (Constitution Article 21)

| Dimension | Impact Assessment & Strategy |
| :--- | :--- |
| **Affected Backend Modules** | `nestjs-school-api-v1/src/modules/operations/fees-finance/` (extends `FeesFinanceService`, `FeesFinanceController`, adds `SiblingPolicyService`).<br>`nestjs-school-api-v1/src/modules/operations/ledger/` (uses existing `DISCOUNTS_WAIVERS` mapping).<br>`nestjs-school-api-v1/src/modules/people/parents/` (reuses `ParentStudents` multi-child links). |
| **Database Impact** | Adds `SiblingPolicies` and `SiblingDiscountTiers` models (or structured policy JSON on `SchoolSettings` / `FeeStructures`) with multi-tenant `schoolId` indexing. Zero destructive alterations to existing `fee_invoices`, `fee_adjustments`, or `parent_students` tables. |
| **API Impact** | Adds Sibling Policy CRUD & Simulation endpoints (`GET /api/v1/fees-finance/sibling-policy`, `POST /api/v1/fees-finance/sibling-policy`, `POST /api/v1/fees-finance/sibling-policy/preview`). Extends `POST /api/v1/fees-finance/invoices/generate` with `applySiblingDiscounts` flag. |
| **Frontend Impact** | Adds **Sibling Policy Rules** configuration view and simulation drawer in `src/features/fees-finance/components/` and enhances invoice generation dialog with live discount previews. |
| **Security Impact** | Restricted to `FINANCE_CONTROL_ROLES` (`Admin`, `Superadmin`, `Accountant`, `Manager`). Tenant isolation enforced at database query level with `schoolId`. |
| **Migration Impact** | Safe additive migration for sibling policy rules tables. Fully backward-compatible with manual invoice generation workflows. |

---

## 3. User Journey & Step-by-Step Workflow

```text
[Configure Sibling Policy Tiers] -> [Run Batch Invoice Simulation] -> [Review Sibling Discount Preview] -> [Generate Invoices + Credit Adjustments] -> [Ledger Journal & Parent Visibility]
```

1. **Policy Configuration:**
   - Accountant navigates to **Fees & Finance &rarr; Sibling Policy**.
   - Defines ranking criteria (**By Age / Date of Birth** or **By Admission Date**).
   - Configures tiered rates:
     - 1st Child: 0% discount (pays 100%)
     - 2nd Child: 10% discount (pays 90%)
     - 3rd Child: 20% discount (pays 80%)
     - 4th+ Child: 25% discount (pays 75%)
   - Restricts applicability to qualifying fee types (e.g. `Tuition` only).
2. **Simulation & Dry-Run Preview:**
   - When preparing batch term billing, accountant clicks **"Preview Sibling Discounts"**.
   - The engine groups enrolled students by parent/guardian, sorts siblings by rank, calculates gross tuition, discount amount, and net balance, and flags any unlinked siblings or anomalies.
3. **Automated Batch Billing Execution:**
   - Accountant triggers **Generate Invoices** with `applySiblingDiscounts: true`.
   - The engine generates standard `FeeInvoices` with gross amount, automatically generates a `Credit` `FeeAdjustments` record with full audit metadata (`SIBLING_DISCOUNT`, rank, policy ID, sibling IDs), and sets the net balance accordingly.
4. **Ledger & Parent Settlement:**
   - Double-entry journal records Debit: `DISCOUNTS_WAIVERS` and Credit: `STUDENT_RECEIVABLE`.
   - Installments are generated based on the net adjusted balance.
   - Parent portal displays transparent itemization: Gross Tuition - Sibling Discount (2nd Child 10%) = Net Due.

---

## 4. UX & Design Requirements

### 4.1 Interface Layout & Component Hierarchy
- **Policy Management Card:** Interactive tier builder with visual badges (1st Child, 2nd Child, 3rd+ Child), percentage/fixed amount selectors, and qualifying fee type toggles.
- **Simulation Table:** Filterable roster view showing Family Name, Student Name, Sibling Rank, Base Amount, Discount %, Discount Amount, and Final Payable.
- **Invoice Generation Integration:** Sibling policy toggle switch with estimated total family discounts preview summary.

### 4.2 Localization & Accessibility (RTL / LTR)
- Full Arabic and English terminology (`سلم خصومات الإخوة`, `الترتيب العمري`, `النسبة المئوية`, `المبلغ الصافي`).
- Zero layout shifting in RTL mode.

---

## 5. Backend & Service Architecture

### 5.1 Modular Ownership & Key Services
- **New Service:** `SiblingPolicyService` in `nestjs-school-api-v1/src/modules/operations/fees-finance/services/sibling-policy.service.ts`.
- **Integration:** Injected into `FeesFinanceService.generateInvoices()`.
- **Relationship Resolution:** Uses `ParentStudentRepository` to find all active siblings sharing the same guardian user ID.

### 5.2 Business Rules & Calculation Engine
1. **Active Sibling Scope:** A student only counts towards sibling rank if `status === 'Active'` and `isDeleted === false`.
2. **Sibling Ranking Algorithm:**
   - If ranking by `AGE`: Sort by `birthDate` ascending (older child = rank 1). If birthdate is tied or null, fallback to `createdAt` / `admissionNumber`.
   - If ranking by `ADMISSION_DATE`: Sort by `createdAt` ascending.
3. **Fee Type Matching:** Sibling discount applies only if the fee structure's `feeType` matches one of the policy's qualifying types (default: `['Tuition', 'TUITION', 'Academic', 'Annual']`).
4. **Immutable Ledger Rule:** Discounts are recorded as `FeeAdjustments` of type `Credit` and journaled against `DISCOUNTS_WAIVERS`, never by overwriting the master `FeeStructures` base price.

---

## 6. Acceptance Criteria

- [ ] **AC-1:** System groups students by shared parent/guardian ID and calculates sibling rank accurately according to configured policy.
- [ ] **AC-2:** Sibling discounts calculate accurately according to configured tier percentages/fixed amounts.
- [ ] **AC-3:** Discounts only apply to eligible fee types (e.g. Tuition) and ignore non-qualifying fees (e.g. Transport/Uniform).
- [ ] **AC-4:** Inactive, graduated, or transferred siblings do not qualify for discounts and do not inflate sibling rank for remaining children.
- [ ] **AC-5:** Every discount creates an explicit `Credit` `FeeAdjustments` record with complete audit metadata (`policyId`, `siblingRank`, `parentUserId`, `siblingStudentIds`).
- [ ] **AC-6:** Double-entry journal correctly debits `DISCOUNTS_WAIVERS` and credits `STUDENT_RECEIVABLE`.
- [ ] **AC-7:** Simulation/dry-run endpoint allows finance staff to preview discounts and family groupings before committing.
- [ ] **AC-8:** Full RTL Arabic and English localization for all policy settings, simulation previews, and invoice summaries.

---

## 7. Verification & Testing Plan

### 7.1 Automated & Unit Tests
- Service unit tests for `SiblingPolicyService`:
  - 3 children in same family -> Rank 1 (0%), Rank 2 (10%), Rank 3 (20%).
  - Family with 1 active and 1 graduated child -> Active child treated as Rank 1.
  - Multi-parent / blended family links resolution.
  - Calculation rounding to 2 decimal places.
- Backend build: `npm run build`.
- Frontend verification: `npx tsc --noEmit`, `npm run check:nav`, `npm run check:i18n`.

### 7.2 Manual Verification
- Create 3 test students under 1 parent.
- Configure Sibling Policy: 1st child 0%, 2nd child 15%, 3rd child 25%.
- Run dry-run simulation -> verify rank assignment and calculated discount amounts.
- Generate invoices -> verify invoices, adjustment records, installments, and ledger journal lines.
