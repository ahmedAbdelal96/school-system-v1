# ADR-20260927-005: Family 360 / Parent Account Intelligence Architecture

**Status:** Accepted  
**Date:** 2026-09-27  
**Author:** Senior Product Architect & Full-Stack Engineer  
**Context:** Smart School Platform — People Management & FinTech Core  

---

## 1. Context and Problem Statement

The Smart School platform models students individually with granular records for academics, attendance, health, and tuition invoices. However, in K-12 education, the fundamental commercial, safeguarding, and decision-making entity is the **Family / Household Unit**.

School leaders and finance teams faced major friction:
- Understanding a family's overall financial health required manually finding every child, loading each student ledger, and calculating cumulative balances.
- Sibling discounts applied under the Automated Sibling Discount Engine could only be audited on separate invoice adjustment lines.
- Assessing relationship health (e.g. VIP families, multi-child at-risk situations, attendance issues across siblings) was impossible from a single screen.

A unified **Family 360 / Parent Account Intelligence** layer was needed without creating isolated screens or duplicating student/finance logic.

---

## 2. Decision & Architectural Hierarchy

We establish a clear data ownership and navigation hierarchy:

```text
               +-----------------------------------+
               |        Family 360 Account         |
               | (Parent Profile & Household Unit) |
               +-----------------+-----------------+
                                 |
        +------------------------+------------------------+
        |                                                 |
+-------v-------+                                 +-------v-------+
| Active Student|                                 | Consolidated  |
|   Network     |                                 | Financial BI  |
+-------+-------+                                 +-------+-------+
        |                                                 |
+-------v-------+                                 +-------v-------+
|  Student 360  |                                 | Double-Entry  |
|   Workspace   |                                 | General Ledger|
+---------------+                                 +---------------+
```

### 2.1 Separation of Concerns: Family 360 vs. Student 360
1. **Student 360 (`/admin/students/[id]`):** Focuses on the individual learner's academic health, attendance logs, behavioral radar, clinic records, and specific fee assignments.
2. **Family 360 (`/admin/parents/[id]`):** Focuses on the household relationship, guardian contacts, multi-child network, cumulative tuition liabilities, sibling discount history, and family-level risk alerts.
3. **Seamless Navigation:** Family 360 provides 1-click jumps into each child's Student 360 workspace, and Student 360 provides 1-click jumps back to Family 360.

### 2.2 Financial & Discount Consumption Model (Zero Recalculation)
- Family 360 **never mutates or recalculates** financial balances or sibling discounts.
- It consumes the immutable truth posted in `FeeInvoices`, `FeePayments`, and `FeeAdjustments` (posted by the Sibling Discount Engine).
- Strict Double-Entry Ledger integrity is maintained without duplicate calculation engines.

### 2.3 Shared Design System Primitives (ARCH-DASH-001)
Family 360 strictly reuses standard dashboard components:
- `ActionToolbar` for top context actions
- `KpiCard` for metrics
- `RiskCenterCard` for multi-domain alerts
- `ActivityTimeline` for chronological events
- `DataTableWidget` for invoice and payment breakdowns

---

## 3. Security & Multi-Tenancy

- **School Scoping:** All operations enforce `@Auth({ schoolScoped: true })` preventing cross-tenant leakage.
- **Role-Based Masking:**
  - `OWNER`, `PRINCIPAL`, `ADMIN`, `ACCOUNTANT`: Full visibility of financial standing, aging buckets, and sibling discount records.
  - `TEACHER`: Financial metrics masked (`••••••`), focusing on academic & attendance indicators.
  - `PARENT`: Access strictly scoped to their own family record.

---

## 4. Consequences & Benefits

- **Zero UI Duplication:** Fully leverages established dashboard components and design tokens.
- **High Performance:** Aggregates family intelligence concurrently with high-speed in-memory caching.
- **Enterprise-Grade Governance:** Guarantees 100% adherence to the Smart School Constitution (`CONST-001`).
