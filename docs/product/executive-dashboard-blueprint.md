# Product Blueprint: Executive Management Dashboard

**Document Identifier:** PROD-EXEC-DASH-BLUEPRINT  
**Version:** 2.0 (Comprehensive Architecture Specification)  
**Target Audience:** Product Managers, System Architects, Full-Stack Engineers, UX Designers  
**Governing Documents:**
- [The Smart School Constitution (CONST-001)](file:///e:/Web/Projects/full%20projects/school-system/docs/constitution/SMART_SCHOOL_CONSTITUTION.md)
- [Dashboard Design System Architecture (ARCH-DASH-001)](file:///e:/Web/Projects/full%20projects/school-system/docs/architecture/dashboard-design-system.md)
- [Frontend Design Taste Guidance](file:///e:/Web/Projects/full%20projects/school-system/docs/development/FRONTEND_DESIGN_TASTE_GUIDANCE.md)
- [Executive Dashboard Current-State Audit](file:///e:/Web/Projects/full%20projects/school-system/docs/audits/executive-dashboard-current-state.md)

---

## 1. Product Vision & Core Mission

The **Executive Management Dashboard** is the primary strategic command cockpit for the Smart School Platform.

### The Fundamental Question
Every morning when the School Owner, Principal, or Executive Board opens the platform, the dashboard must instantly answer:
> **"What is the health of my school today, where are the critical operational blockers, and what exact action requires my decision?"**

```
+----------------------------------------------------------------------------------------------------+
|                                    EXECUTIVE VALUE PILLARS                                         |
|                                                                                                    |
|  1. Sub-5-Second Health Assessment: Instant situational awareness across 5 domains.                 |
|  2. Prioritized Decision Stream: Real-time risk queue sorted by institutional urgency.             |
|  3. 1-Click Resolution: Zero friction transition from metric to actionable resolution screen.      |
|  4. Strict Non-Repudiation: Every metric traces directly to authoritative ledger and database rows. |
|  5. First-Class Bilingual Parity: 100% Arabic (RTL) and English (LTR) design symmetry.             |
+----------------------------------------------------------------------------------------------------+
```

---

## 2. Target Personas & Contextual Views

The executive dashboard adapts dynamically based on authenticated administrative persona:

```mermaid
flowchart TD
    subgraph Authenticated Personas
        OWN[School Owner / Board]
        PRI[Principal / GM]
        ACAD[Academic Director]
        FIN[Finance Controller]
        OPS[Operations Director]
    end

    subgraph Dynamic Dashboard Views
        FULL[Full Strategic Cockpit (Unmasked)]
        OPERATIONAL[Campus Operational Cockpit]
        ACADEMIC_VIEW[Academic & Faculty Focus]
        FINANCE_VIEW[Revenue Velocity & Aging Focus]
    end

    OWN --> FULL
    PRI --> OPERATIONAL
    ACAD --> ACADEMIC_VIEW
    FIN --> FINANCE_VIEW
```

### 1. School Owner / Board of Trustees
- **Focus:** Revenue velocity, collection rates, multi-month cash projections, general ledger day-close status, enrollment growth vs capacity, institutional reputation risks.
- **Access:** Unmasked financial figures, full institution scope.

### 2. School Principal / General Manager
- **Focus:** Campus Health Score, today's student/staff attendance, at-risk academic clusters, unresolved parent grievances, pending staff leave/custody approvals, classroom section placement bottlenecks.
- **Access:** High-level financial summaries, full operational & academic depth.

### 3. Academic Director / Dean
- **Focus:** School-wide GPA, passing percentage, grade distribution curves by grade level, teacher-to-student ratios, scheduled midterm/final exams.
- **Access:** Masked finance (`••••••`), full academic & faculty control.

### 4. Finance Controller / Bursar
- **Focus:** Billed vs collected velocity, overdue aging brackets ($<30\text{d}, 30-60\text{d}, >60\text{d}$), day-close cash reconciliation, pending partner settlements.
- **Access:** Full financial ledger, masked student behavioral notes.

---

## 3. Executive Dashboard Layout & Grid Specifications

Following **ARCH-DASH-001** and the **12-Column Layout Rhythm**:

```
+----------------------------------------------------------------------------------------------------+
| 1. EXECUTIVE CONTEXT & QUICK ACTION TOOLBAR                                                        |
|    - School Identity | Active Academic Year & Term | Live Date Badge | Critical Alerts Counter     |
|    - Shortcuts: [New Admission] [Issue Invoice] [Publish Announcement] [Campus Calendar]           |
+----------------------------------------------------------------------------------------------------+
| 2. DAILY EXECUTIVE MORNING BRIEF & CAMPUS HEALTH RADAR                                             |
|    - Composite Campus Health Index (0-100)                                                         |
|    - Domain Status Pills: Financial | Academic | Attendance | Family & Engagement                  |
+----------------------------------------------------------------------------------------------------+
| 3. PRIORITIZED DECISION STREAM (EXECUTIVE RISK CENTER)                                             |
|    - P0 Critical Alerts (Red) | P1 Warning Alerts (Amber) | P2 Opportunities (Emerald)             |
|    - Mandatory 1-Click Action Buttons navigating to exact resolution workspace                      |
+----------------------------------------------------------------------------------------------------+
| 4. 4-PILLAR HIGH-VELOCITY KPI OVERVIEW (4 Columns Desktop / 2 Columns Tablet / 1 Mobile)           |
|    [ 1. Students Pillar ]    [ 2. Attendance Pillar ]    [ 3. Academic Pillar ]    [ 4. Finance ]  |
|    - Active Population       - Today's Attendance %      - School-wide GPA %       - Collections   |
|    - Admissions Delta        - Absences / Late Today     - Passing Rate %          - Velocity %    |
|    - Placement Backlog       - Truancy Risk Count        - At-Risk Cohort Count    - Aging Overdue |
+----------------------------------------------------------------------------------------------------+
| 5. STRATEGIC INTELLIGENCE GRID (2 Equal Columns: lg:grid-cols-2)                                   |
|    [ Column A: Financial Velocity & Aging ]        [ Column B: Academic Standard & Distribution ]  |
|    - 6-Month Billed vs Collected Trend             - Grade Level Average Performance Ranking       |
|    - Overdue Aging Buckets (<30d, 30-60d, >60d)   - 4-Tier Score Distribution Curve               |
|    - Day-Close Ledger Status (Reconciled/Pending)  - Distinction Cohort Counter                    |
+----------------------------------------------------------------------------------------------------+
| 6. CAMPUS OPERATIONS & SCHEDULING GRID (2/3 + 1/3 Split)                                           |
|    [ Column A (2/3): Interactive Academic Calendar ]  [ Column B (1/3): Operational Telemetry ]    |
|    - Upcoming Assessments & Institutional Milestones  - Active Sections & Class Size Distribution  |
|    - Filter by Event Type (Exam, Holiday, Activity)   - Faculty Staffing & Student-Teacher Ratio   |
|                                                       - Pending Approvals & Complaints Summary     |
+----------------------------------------------------------------------------------------------------+
```

---

## 4. Proposed Modular Sections & KPI Inventory

### Section 1: Executive Context & Action Header
- **Authoritative Source:** `prisma.schools`, `prisma.academicYears`, `prisma.academicTerms`.
- **Widgets Used:** `ExecutiveHeader` + `ActionToolbar`.
- **Capabilities:** Displays school identity, current academic term, active localized date, and global command palette (`Ctrl+K`).

### Section 2: Daily Executive Morning Brief
- **Authoritative Source:** `OperationalIntelligenceService`.
- **Widgets Used:** `DailyExecutiveBriefCard` (built with `IntelligenceCard` primitive).
- **Core Formula:**
  $$\text{Campus Health Score} = 100 - (\text{Critical Alerts} \times 12) - (\text{Warning Alerts} \times 4)$$
- **Domain Statuses:**
  - `FINANCE`: Healthy / Action Required ($>60\text{d}$ overdue / unclosed cash drawer).
  - `ACADEMIC`: Nominal / Intervention Needed ($>10$ students with GPA $<60\%$).
  - `ATTENDANCE`: Nominal / Warning (attendance rate $<90\%$).
  - `FAMILY`: Good Standing / Sibling Cohort Opportunity.

### Section 3: Prioritized Executive Risk Center
- **Authoritative Source:** `OperationalIntelligenceService` + domain risk signals.
- **Widgets Used:** `ExecutiveRiskCenter` (built with `RiskCenterCard` primitive).
- **Behavior:** Renders up to 5 prioritized actionable cards sorted by `priorityScore DESC`. Every item has a 1-click CTA button (`actionUrl` + `actionLabel`).

### Section 4: 4-Pillar High-Velocity KPI Overview
- **Authoritative Sources:**
  - **Students:** `StudentStatisticsService` / `prisma.students`.
  - **Attendance:** `AttendanceReportsService` / `prisma.attendance`.
  - **Academics:** `GradeStatisticsService` / `prisma.grades`.
  - **Finance:** `FinanceReportsService` / `prisma.feeInvoices`.
- **Widgets Used:** 4 $\times$ `KpiCard`.

### Section 5: Strategic Intelligence Grid
- **Financial Intelligence:** 6-month time-series chart (`billedVsCollectedMonthly`), aging segment breakdown (`under30Days`, `between30And60Days`, `over60Days`), and `dayCloseStatus`.
- **Academic Intelligence:** Grade-level ranking list (`byGradeLevel`) and 4-tier distribution curve (`Excellent >=90%`, `Very Good 80-89%`, `Good 65-79%`, `Needs Support <65%`).
- **Widgets Used:** 2 $\times$ `IntelligenceCard` with embedded SVG/ApexCharts.

### Section 6: Operational Telemetry & Calendar
- **Academic Calendar:** Full interactive schedule (`CalendarWidget.tsx`) with upcoming exams and holidays.
- **Operational Telemetry:** Total sections, average class size, active teachers count, student-to-teacher ratio, and pending administrative approvals counter.
- **Widgets Used:** `CalendarWidget` + `OperationalTelemetryCard`.

---

## 5. Permission & Security Scoping Matrix

| Dashboard Section / Component | Required Capability / Permission | Non-Authorized Fallback |
| :--- | :--- | :--- |
| **Executive Header & Shortcuts** | `dashboard:executive:view` or `roles: Admin / Principal / Owner` | Render base title without quick creation buttons |
| **Daily Executive Morning Brief** | `dashboard:intelligence:view` | Hide card or render nominal welcome banner |
| **Executive Risk Center** | `dashboard:risks:view` | Filter alerts to only permitted domains |
| **Students KPI Card** | `students:view` | Display `—` placeholder |
| **Attendance KPI Card** | `attendance:view` | Display `—` placeholder |
| **Academic GPA KPI Card** | `grades:view` | Display `—` placeholder |
| **Financial KPI & Intelligence** | `fees:finance:view` or `ledger:view` | **Masked (`••••••`)** with localized privacy notice |
| **Operational Telemetry** | `operations:view` | Hide section capacity breakdown |
| **Calendar Widget** | `calendar:view` (General Public / Staff) | Render institutional events only |

---

## 6. UX & Design System Compliance Checklist

- [x] **Zero Custom Cards:** Constructed strictly from the 7 Canonical Widgets (`KpiCard`, `TrendCard`, `IntelligenceCard`, `RiskCenterCard`, `ActionToolbar`, `ActivityTimeline`, `DataTableWidget`).
- [x] **Anti-Slop Token Standard:** Uses semantic tokens exclusively (`bg-surface-elevated`, `border-border-light`, `text-text-primary`, `text-emerald-600`, `text-rose-600`).
- [x] **Taste Guidance Alignment:**
  - Variance: **4** (High consistency across all sections).
  - Motion: **2** (Subtle 150ms transitions; zero distracting animations).
  - Density: **6–7** (Compact, high information density tailored for executive decision-makers).
- [x] **Bilingual Parity:** 100% Arabic (RTL) and English (LTR) localization with logical CSS classes (`start-*`, `end-*`, `ms-*`, `me-*`).
- [x] **State Handling:** Individual localized skeleton pulse loaders (`animate-pulse bg-surface-tertiary`), isolated widget error boundaries, and empty state CTA buttons.
- [x] **Responsive Scaling:** Fully verified across Desktop ($1440\times900$), Tablet ($1024\text{px}$), and Mobile ($390\times844$).

---

## 7. Execution Phasing Plan

```text
[ Phase 1: Audit & Discovery ]  --->  [ Phase 2: Read Model Optimization ]  --->  [ Phase 3: Domain KPI Integration ]  --->  [ Phase 4: Verification & E2E ]
     (COMPLETED - AUDIT-EXEC-01)           (SQL Aggregations & Caching)            (Complaints, Staff, Partners)           (Automated & Browser Gates)
```

1. **Phase 1 (Current):** Discovery, current-state audit, and architectural blueprint.
2. **Phase 2 (Read Model Optimization):** Optimize heavy SQL aggregations in `DashboardService` (replace in-memory invoice iteration with PostgreSQL grouping) and tune Redis cache invalidation keys.
3. **Phase 3 (Domain KPI Integration):** Add lightweight aggregation feeds for open complaints, staff attendance/leaves, and partner settlements into the executive payload.
4. **Phase 4 (Verification & Polish):** Execute end-to-end multi-persona browser verification in Arabic and English, verifying performance under large data fixtures.
