# Feature Specification: Family 360 / Parent Account Intelligence

**Status:** Approved  
**Target Milestone:** Q1-M3  
**Feature Owner:** Senior Product Architect & Full-Stack Engineer  
**Related Epic:** People Management & FinTech Core  

---

## 1. Business Problem & Motivation

### 1.1 User Story Framing (Mandatory — Constitution Article 19)
- **As a** School Owner, Principal, Finance Manager, or Parent Relations Officer
- **I want** a consolidated, 360-degree Family Intelligence profile aggregating all linked children, total household financial obligations, sibling discount history, operational risks, and multi-domain activity stream into a single workspace
- **So that** I can instantly understand the complete family relationship, make informed fee & discount decisions, address delinquency or truancy risks across all siblings, and provide high-touch parent relationship management with zero fragmented lookups.

### 1.2 The Real School Problem
In traditional school ERPs, records are siloed by student. When a parent contacts the administration or when tuition defaults occur, administrators must manually piece together information across disconnected screens:
1. Open each child's individual student profile to count active enrollments.
2. Manually tally invoices across different student accounts to find total household debt.
3. Check whether sibling discounts were applied correctly according to school policy.
4. Dig through audit logs to see payment histories and communication records.

This fragmentation leads to:
- Inaccurate sibling discount assessments and billing disputes.
- Financial blind spots where families accumulate massive multi-child debt without early detection.
- Subpar parent experience due to administrative staff lacking the complete family context during meetings.

### 1.3 Target Users & Personas
- **Primary Personas:**
  - **School Owner & Principal:** Strategic understanding of family status, VIP relationship handling, and multi-child retention.
  - **Finance Manager & Accountant:** Complete family billing standing, aging receivables breakdown, sibling discount verification, and collection actions.
  - **Parent Relations Officer / Registrar:** Fast family lookup, primary guardian contacts, and enrollment opportunities for additional siblings.
- **Secondary Personas:**
  - **Teacher:** Academic & behavioral context for students within the family (with financial data masked).
  - **Parent:** Transparent, unified view of their household standing in the parent portal.

### 1.4 Business & Product Value
- **Operational Value:** Reduces family lookup and cross-student reconciliation time from 15 minutes to under 5 seconds.
- **Financial Value:** Eliminates uncollected multi-child debt with proactive aging buckets and automated risk alerts.
- **Engagement Value:** Empowers leadership with instant family relationship context for parent conferences and admissions retention.

---

## 2. User Journey & Step-by-Step Workflow

```text
[Step 1: Discovery via Omnibox / Parents List / Student 360]
       ↓
[Step 2: Family 360 Header & Executive Posture (Identity, VIP/Risk, Standing)]
       ↓
[Step 3: Family Children Network (Active Students, Grades, Attendance, Balances)]
       ↓
[Step 4: Financial & Sibling Discount Intelligence (Gross, Discounts, Net, Aging)]
       ↓
[Step 5: Actionable Risk Center & Multi-Domain Activity Timeline]
```

1. **Discovery & Access:**
   - Universal Omnibox (`Ctrl+K`): Searching parent name or national ID immediately opens `/[locale]/admin/parents/[id]`.
   - Admin Parents Directory (`/[locale]/admin/parents`): Clicking any parent opens the Family 360 workspace.
   - Student 360 Family Section: Clicking "View Family 360" or the parent card navigates directly to the family profile.
2. **Executive Overview:**
   - Header displays primary guardian, contact details, number of active enrolled children, family VIP / At-Risk status, and financial health badge.
3. **Children Network:**
   - Visual cards and structured table for each child showing grade level, class, academic standing, attendance rate, financial balance, sibling rank, and 1-click link to Student 360.
4. **Consolidated Financial Intelligence:**
   - High-level KPI cards for Total Billed, Total Paid, Total Outstanding, and Sibling Discounts.
   - Receivable aging distribution buckets (Current, 31-60d, 61-90d, 90d+).
   - Sibling discount audit history detailing applied percentage, rules, and credit adjustments.
5. **Risk Center & Activity Stream:**
   - Canonical `RiskCenterCard` alerting to high-balance aging, missing national IDs, or sibling discount anomalies with 1-click action triggers.
   - Chronological `ActivityTimeline` aggregating financial payments, attendance alerts, academic milestones, and admission records across all siblings.

---

## 3. UX & Design Requirements (ARCH-DASH-001)

### 3.1 Design System Primitives Reused (Zero UI Duplication)
- **`ActionToolbar`**: Top workspace toolbar with Quick Actions (Create Payment Intent, Send Family Notice, Edit Profile, Export Statement).
- **`KpiCard`**: Family summary metrics (Children Count, Total Billed, Total Paid, Outstanding Balance).
- **`RiskCenterCard`**: Unified multi-domain severity alerts (`CRITICAL`, `WARNING`, `INFO`) with mandatory CTAs.
- **`ActivityTimeline`**: Unified event feed with domain badges and date formatting.
- **`DataTableWidget`**: Invoices and payments breakdown across children.
- **Design Tokens**: Standard surface, border, and brand colors (`bg-surface-elevated`, `border-border-light`, `text-text-primary`, `text-brand-500`).

### 3.2 Responsive & RTL Parity
- Full bidirectional support (Arabic RTL and English LTR) with zero layout shifting.
- Responsive grid scaling seamlessly from mobile (390×844) to desktop viewports (1440px+).

---

## 4. Backend & Service Architecture

### 4.1 Modular Structure
- **Domain:** `nestjs-school-api-v1/src/modules/people/parents`
- **New Service:** `FamilyIntelligenceService` (`family-intelligence.service.ts`)
  - Concurrently aggregates parent profile, linked students, academic/attendance summaries, financial balances, sibling discounts from `FeeAdjustments`, risk synthesis, and multi-domain timeline.
  - Caches aggregated response in Redis/in-memory cache for high-velocity queries.
- **Controller Extension:** `ParentsController` (`parents.controller.ts`)
  - Exposes `GET /parents/:id/intelligence` with `@Auth({ schoolScoped: true })`.

### 4.2 Data Ownership & Aggregation Rules
- **Student Data:** Sourced from `Students`, `Users`, `GradeLevels`, `Classes`.
- **Financial Truth:** Sourced from `FeeInvoices`, `FeePayments`, `FeeAdjustments` (`Credit` sibling adjustments). Gross totals remain unmutated; adjustments represent discount postings.
- **Double-Entry Ledger:** Consumes approved journals without recalculation or mutation.

---

## 5. Database Impact (Article 21 Change Impact Analysis)

### 5.1 Schema Impact
- **No destructive schema changes required.**
- Reuses existing models: `Parents`, `ParentStudents`, `Students`, `Users`, `FeeInvoices`, `FeePayments`, `FeeAdjustments`, `StudentWallets`, `Attendance`, `Grades`.

### 5.2 Multi-Tenant Safety
- All database queries enforce strict `schoolId` scoping.
- Access checks ensure the parent and linked students belong to the current authenticated tenant.

---

## 6. API Specifications & Data Contracts

### 6.1 Family Intelligence Endpoint

**Endpoint:** `GET /parents/:id/intelligence`  
**Auth:** `@Auth({ roles: ['ADMIN', 'PRINCIPAL', 'ACCOUNTANT', 'TEACHER'] })`  

**Response DTO (`FamilyIntelligenceResponseDto`):**
```typescript
export interface FamilyIntelligenceResponse {
  family: {
    id: string;
    userId: string;
    fullName: string;
    nameAr: string | null;
    email: string | null;
    phone: string | null;
    avatar: string | null;
    relationship: string | null;
    nationalId: string | null;
    address: string | null;
    status: 'VIP' | 'NORMAL' | 'AT_RISK';
    financialStanding: 'GOOD_STANDING' | 'PENDING' | 'OVERDUE' | 'DEFAULT';
    totalChildrenCount: number;
    activeChildrenCount: number;
  };
  children: Array<{
    id: string;
    studentId: string;
    fullName: string;
    nameAr: string | null;
    avatar: string | null;
    gradeLevel: string;
    className: string;
    status: string;
    siblingRank: number;
    academicAverage: number;
    attendanceRate: number;
    financial: {
      billed: number;
      paid: number;
      outstanding: number;
      siblingDiscountAmount: number;
      siblingDiscountPercent: number;
    };
  }>;
  financial: {
    currency: string;
    totalBilled: number;
    totalPaid: number;
    totalOutstanding: number;
    totalSiblingDiscounts: number;
    totalWalletBalance: number;
    agingBuckets: {
      current: number;    // 0-30 days
      days30To60: number; // 31-60 days
      days60To90: number; // 61-90 days
      days90Plus: number; // 90+ days
    };
    invoices: Array<{
      id: string;
      invoiceNumber: string;
      studentName: string;
      title: string;
      totalAmount: number;
      paidAmount: number;
      balanceAmount: number;
      status: string;
      dueDate: string;
    }>;
    payments: Array<{
      id: string;
      receiptNumber: string;
      studentName: string;
      amount: number;
      paymentDate: string;
      method: string;
    }>;
  };
  siblingDiscounts: Array<{
    adjustmentId: string;
    studentId: string;
    studentName: string;
    invoiceNumber: string;
    siblingRank: number;
    discountPercent: number;
    discountAmount: number;
    effectiveDate: string;
  }>;
  risks: Array<{
    id: string;
    domain: 'FINANCE' | 'ACADEMIC' | 'ATTENDANCE' | 'ADMINISTRATIVE';
    severity: 'CRITICAL' | 'WARNING' | 'INFO';
    title: string;
    explanation: string;
    ctaLabel?: string;
    ctaHref?: string;
  }>;
  timeline: Array<{
    id: string;
    category: 'FINANCE' | 'ACADEMIC' | 'ATTENDANCE' | 'ADMINISTRATIVE';
    title: string;
    description: string;
    timestamp: string;
    actorName?: string;
    metadata?: Record<string, any>;
  }>;
}
```

---

## 7. Security & Role-Based Masking
- **Owner / Principal / Admin:** Full visibility of all domains, finances, discounts, and risks.
- **Accountant / Finance:** Full visibility of financial data, sibling discounts, and invoices.
- **Teacher:** Academic & attendance metrics displayed; financial values masked with `••••••`.
- **Parent:** Restricted to their own family record via the authenticated Parent Portal.

---

## 8. Quality & Verification Gates
1. **Backend Unit Tests:** `npm test -- family-intelligence.service.spec.ts`
2. **Backend Compilation:** `npm run build` (`nest build`)
3. **Frontend Typechecks:** `npx tsc --noEmit`
4. **i18n & Navigation Verification:** `npm run check:i18n` and `npm run check:nav`
