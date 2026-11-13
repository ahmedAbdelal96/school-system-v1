# Feature Specification: Executive Dashboard for School Owner & Principal

**Status:** Approved — In Implementation  
**Target Milestone:** Q1 Ergonomics & Executive Intelligence  
**Feature Owner:** Senior Product Architect & Engineering Lead  
**Related Epic:** Executive Intelligence, Operational Cockpit, School Health  

---

## 1. Business Problem & Motivation

### 1.1 User Story Framing (Mandatory — Constitution Article 19)
- **As a** School Owner, Principal, or Executive General Manager
- **I want** a unified real-time Executive Dashboard displaying composite operational, academic, attendance, and financial health metrics in a single decision cockpit
- **So that** I can instantly gauge institution performance every morning, spot risks (overdue tuition, truancy spikes, grade anomalies, pending placements), and make high-conviction strategic decisions without manually navigating through disconnected sub-modules.

### 1.2 The Real School Problem
In typical school management environments, executive leadership lacks a consolidated command view. To answer fundamental daily questions ("Are fee collections on track?", "What is today's campus attendance rate?", "Which grades are underperforming?", "What critical operational blockers exist?"), principals and owners are forced to request ad-hoc manual spreadsheets or click through multiple disparate pages. This leads to decision latency, unnoticed revenue leakage, and delayed student intervention.

### 1.3 Target Users & Personas
- **Primary Persona:** School Owner, Principal, Academic Director, Executive Director
- **Secondary Persona:** Vice Principal, Operations Manager, Finance Controller
- **Scoped Personas:** Teachers (viewing academic performance subsets) and Accountants (viewing financial performance subsets).

### 1.4 Business & Product Value
- **Decision Speed:** Reduces time-to-insight for daily school health evaluation from 30+ minutes across 6 tabs to **under 5 seconds**.
- **Financial Velocity:** Highlights uncollected tuition age brackets, day-close reconciliations, and collection velocity rate.
- **Risk Mitigation:** Surface early alerts for truancy risks (<80%), failing academic clusters, and stalled admissions workflows.
- **Zero UI Duplication:** Upgrades existing dashboard foundations while reusing design tokens, shared UI atoms, and chart ergonomics.

---

## 2. Article 21 Change Impact Analysis Protocol

### 2.1 Affected Modules
- **Backend (`nestjs-school-api-v1`):**
  - `src/modules/platform/dashboard` &mdash; Modernize `DashboardService`, `DashboardController`, and introduce `ExecutiveDashboardDto`.
  - Aggregation integrations with `Students`, `Attendance`, `Grades`, `FeesFinance`, `Staff`, and `AcademicCalendar`.
- **Frontend (`school-dashboard`):**
  - `src/features/dashboard/components/` &mdash; Modernize `DashboardPage.tsx`, `StatsOverview.tsx`, and introduce modular executive widgets (`ExecutiveHeader.tsx`, `SchoolHealthRadar.tsx`, `FinancialIntelligenceCard.tsx`, `AcademicIntelligenceCard.tsx`, `AttendanceOperationsCard.tsx`, `ExecutiveRiskCenter.tsx`).
  - `src/lib/api/dashboard.ts` & `src/lib/api/hooks/use-dashboard.ts` &mdash; Update API client and React Query hooks (`useExecutiveDashboard`).
  - `messages/en/dashboard.json` & `messages/ar/dashboard.json` &mdash; Comprehensive bilingual localization.

### 2.2 Database Impact
- **No breaking schema changes.**
- Aggregates existing tables (`students`, `attendance`, `grades`, `fee_invoices`, `studentFees`, `teachers`, `classes`, `schools`, `academicYears`, `academicTerms`) using optimized indexed queries.

### 2.3 API Impact
- Enhance `GET /api/v1/dashboard/summary` & `GET /api/v1/dashboard/executive` to deliver comprehensive multi-domain intelligence payload with role-based field masking.
- Preserve backward-compatibility for `searchOmnibox`.

### 2.4 Frontend Impact
- Zero UI duplication: Upgrade existing dashboard without adding fragmented styles.
- Strict RTL/LTR layout preservation with responsive grid breakdown (mobile to wide desktop).

### 2.5 Security Impact
- Enforce strict `schoolId` multi-tenancy.
- Role-based privacy masking (e.g. non-financial staff receive masked financial metrics).

### 2.6 Migration & Rollout Plan
- In-place non-disruptive upgrade. Fast in-memory caching (3-5 minutes TTL) to ensure instant sub-200ms page load times.

---

## 3. Executive Dashboard Layout & Component Hierarchy

```text
+----------------------------------------------------------------------------------------------------+
|                                    1. EXECUTIVE SUMMARY HEADER                                     |
|  [School Name (Ar/En)] | [Academic Year & Term] | [Today's Localized Date] | [Alerts Badge (e.g. 4)] |
|  [Quick Shortcuts: New Admission | Issue Invoice | Broadcast Notice | Academic Calendar]           |
+----------------------------------------------------------------------------------------------------+
|                                    2. EXECUTIVE KPI HEALTH ROW                                     |
|  [Students: 1,248]       | [Attendance: 94.2%]    | [Academic Avg: 86.4%]  | [Collected: 8.4M SAR] |
|  (New: +24, Pending: 8)  | (Absences: 42, Late: 11)| (Passing: 94.8%)       | (Velocity: 91.5%)     |
+----------------------------------------------------------------------------------------------------+
|                                    3. CORE INTELLIGENCE GRID                                       |
|  [Financial Intelligence & Collection Trends]      | [Academic Grade Performance & Distribution]   |
|  - Invoiced vs Collected Bar Metric                - Grade Level Rank & GPA Curves                 |
|  - Overdue Aging Buckets (30/60/90 days)           - At-Risk Student Cohort Indicators             |
+----------------------------------------------------------------------------------------------------+
|                                    4. ATTENDANCE & TELEMATICS                                      |
|  [Campus Attendance Movement & Daily Trends]       | [Class Section Utilization & Staff Workload]  |
+----------------------------------------------------------------------------------------------------+
|                                    5. EXECUTIVE RISK CENTER                                        |
|  [Actionable Real-Time Risk Stream: Financial Overdue | Truancy Alerts | Grade Drops | Blockers]   |
|  - Direct 1-Click CTA Buttons (Jump to /admin/fees, /admin/students, /admin/attendance)            |
+----------------------------------------------------------------------------------------------------+
```

---

## 4. Backend & API Specifications

### 4.1 Endpoints
```http
GET /api/v1/dashboard/executive
GET /api/v1/dashboard/summary
```

### 4.2 Data Contracts (DTO)
```typescript
export class ExecutiveDashboardDto {
  schoolHeader: {
    schoolId: string;
    schoolName: string;
    schoolNameAr?: string;
    academicYearName: string;
    academicYearNameAr?: string;
    termName: string;
    termNameAr?: string;
    currentDateIso: string;
    criticalAlertsCount: number;
  };

  kpis: {
    students: {
      totalActive: number;
      newAdmissionsThisMonth: number;
      pendingPlacement: number;
      totalInactive: number;
    };
    attendance: {
      todayAttendanceRate: number;
      absencesToday: number;
      lateToday: number;
      truancyAlertsCount: number;
    };
    academic: {
      averageGrade: number;
      passingRate: number;
      studentsAbove90: number;
      studentsBelow60: number;
    };
    finance: {
      totalBilled: number;
      totalCollected: number;
      outstandingBalance: number;
      collectionRate: number;
      overdueFees: number;
      currency: string;
      isMasked?: boolean;
    };
  };

  financialIntelligence: {
    billedVsCollectedMonthly: Array<{ month: string; billed: number; collected: number }>;
    overdueAging: {
      under30Days: number;
      between30And60Days: number;
      over60Days: number;
    };
    dayCloseStatus: 'RECONCILED' | 'PENDING' | 'DISCREPANCY';
  };

  academicIntelligence: {
    byGradeLevel: Array<{
      gradeLevelId: string;
      gradeLevelName: string;
      averageScore: number;
      studentCount: number;
    }>;
    gradeDistribution: {
      excellent: number; // >= 90
      veryGood: number;  // 80-89
      good: number;      // 65-79
      needsSupport: number; // < 65
    };
  };

  operationalTelemetry: {
    totalClasses: number;
    averageClassSize: number;
    totalTeachers: number;
    studentTeacherRatio: number;
    upcomingCalendarEvents: Array<{
      id: string;
      title: string;
      titleAr?: string;
      eventType: string;
      startDate: string;
    }>;
  };

  riskCenterAlerts: Array<{
    id: string;
    category: 'FINANCIAL' | 'ATTENDANCE' | 'ACADEMIC' | 'OPERATIONAL';
    severity: 'CRITICAL' | 'WARNING' | 'INFO';
    title: string;
    titleAr: string;
    message: string;
    messageAr: string;
    actionUrl: string;
    actionLabel: string;
    actionLabelAr: string;
  }>;
}
```

---

## 5. Component Reuse & Zero UI Duplication Audit

| Component Needed | Reused / Upgraded Pattern | Visual Language Standard |
|---|---|---|
| **KPI Metrics** | Upgrades `StatsOverview.tsx` | Standard `rounded-2xl border bg-surface-elevated p-5 shadow-theme-xs` |
| **Alert Cards** | Reuses Alert System from Student 360 / Omnibox | Standard severity badges (`CRITICAL` rose, `WARNING` amber, `INFO` blue) |
| **Progress & Bars** | Reuses CSS tokens | Standard `bg-brand-500`, `bg-emerald-500`, `bg-amber-500` tracks |
| **Action Buttons** | Reuses `@/components/ui/button` | Standard variant styles with Lucide icons and RTL flips |
| **Quick Shortcuts** | Reuses Next-Intl Link & Button | Standard header action bar |

---

## 6. Acceptance Criteria

- [ ] **AC-1:** School Owner / Principal sees comprehensive school summary header (Academic Year, Term, Alerts) immediately on page load.
- [ ] **AC-2:** 4 High-level KPI cards (Students, Attendance, Academic, Finance) display accurate aggregated data from live database.
- [ ] **AC-3:** Financial data preserves General Ledger truth (invoices, installments, double-entry status).
- [ ] **AC-4:** Non-financial staff have financial metric cards masked cleanly.
- [ ] **AC-5:** Actionable Risk Center alerts allow 1-click navigation directly to the target operational workspace.
- [ ] **AC-6:** Responsive on mobile (stacked) and desktop (grid), with 100% Arabic (RTL) and English (LTR) parity.
- [ ] **AC-7:** Backend tests pass with 100% success and frontend builds with 0 type errors.

---

## 7. Verification & Quality Plan

1. **Backend Unit Testing:** Jest unit tests verifying aggregation, DTO contract, role masking, and alert triggers in `src/modules/platform/dashboard/dashboard.service.spec.ts`.
2. **Frontend Quality Gates:** `npx tsc --noEmit`, `npm run check:nav`, `npm run check:i18n`.
3. **Backend Build:** `npm run build` in `nestjs-school-api-v1`.
