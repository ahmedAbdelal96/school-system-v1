# Smart School System — Dashboard Design System Governance

**Document Identifier:** ARCH-DASH-001  
**Status:** Mandatory & Inviolable Architectural Law  
**Authority:** Smart School Constitution (CONST-001 Articles 3, 4, 5, 6, 7, 8, 17, 18, 20)  
**Applies To:** All Engineers, Designers, Product Managers, and AI Coding Agents  
**Target Repository:** `school-dashboard` (Next.js 16 App Router) & `nestjs-school-api-v1`

---

## 1. Preamble & Inviolable Mandate

This document establishes the **single unified dashboard architecture** for the entire Smart School Operating Platform.

```
+----------------------------------------------------------------------------------------------------+
|                                    INVIOLABLE GOVERNANCE LAW                                       |
|                                                                                                    |
|  1. No dashboard may introduce custom card styles, arbitrary button variants, or ad-hoc themes.   |
|  2. All dashboards across all portals must be composed exclusively from the 7 Shared Widgets.      |
|  3. Every metric displayed must strictly trace to authoritative database models and ledger truth.  |
|  4. Every dashboard must maintain 100% Arabic (RTL) and English (LTR) bidirectional parity.        |
+----------------------------------------------------------------------------------------------------+
```

---

## 2. The 7 Canonical Dashboard Widgets

Every dashboard and workspace in the platform is constructed strictly from seven standardized widget primitives:

```
+----------------------------------------------------------------------------------------------------+
|                                      7 CANONICAL WIDGETS                                           |
|                                                                                                    |
|  [1. KPI Widget]           Single metric / ratio + delta + micro-indicator                         |
|  [2. Trend Widget]         Multi-point time-series, sparklines & periodic comparison               |
|  [3. Intelligence Widget]  Synthesized domain distribution, radar health & predictive telemetry    |
|  [4. Risk Alert Widget]    Real-time prioritized decision stream with 1-click CTA resolution       |
|  [5. Action Widget]        Executive command toolbar with shortcuts, search, and instant modals    |
|  [6. Timeline Widget]      Chronological multi-domain activity stream with category filters        |
|  [7. Data Table Widget]    High-density virtualized data grid with sorting, filters & bulk actions |
+----------------------------------------------------------------------------------------------------+
```

---

### Widget 1: KPI Summary Widget (`KpiCard`)

#### Purpose
Renders a high-impact, single-number or ratio metric with contextual comparison (e.g., month-over-month growth, completion percentage, or alert flag).

#### When to Use
- Macro operational metrics: Active Students, Campus Attendance %, Academic GPA, Tuition Collection Rate.
- Summary department counts: Pending Invoices, Unresolved Complaints, Bus Fleet Live Boarding.

#### When NOT to Use
- For multi-series time-series or multi-category data (use **Trend Widget** or **Intelligence Widget**).
- For non-numerical status lists (use **Risk Alert Widget** or **Timeline Widget**).

#### Anatomy & Specifications
- **Container:** `rounded-2xl border border-border-light bg-surface-elevated p-5 shadow-theme-xs`
- **Header:** Metric label (`text-xs font-bold text-text-secondary`) + domain accent icon using central semantic domain background and foreground tokens.
- **Metric:** Primary number (`text-2xl sm:text-3xl font-extrabold text-text-primary`)
- **Delta Indicator:** Positive/negative change using semantic success/danger text tokens and an accessible non-color indicator.
- **Footer:** Micro-status / quick link (`pt-2 border-t border-border-light flex items-center justify-between`)

---

### Widget 2: Trend & Velocity Widget (`TrendCard`)

#### Purpose
Displays historical time-series data, velocity curves, and period-over-period comparisons (e.g., 6-month tuition billing vs. collections, 30-day attendance trend).

#### When to Use
- Financial revenue velocity and seasonal enrollment patterns.
- Longitudinal academic term performance tracking.
- Daily cafeteria or wallet spending trends.

#### When NOT to Use
- Single point-in-time statistics with no historical dimension.
- Categorical distributions without a time axis.

#### Density & Chart Rules
- Height fixed between `240px` and `320px`.
- Max 3 concurrent data series per chart to avoid visual noise.
- Tooltips must be bilingual, formatted with locale-aware currencies and dates.

---

### Widget 3: Strategic Intelligence Widget (`IntelligenceCard`)

#### Purpose
Visualizes multidimensional synthesized insights, distribution curves, health radars, or aging buckets.

#### When to Use
- **Student 360 Health Radar:** 4-quadrant composite health score (Academic, Attendance, Finance, Behavior).
- **Academic Score Distribution:** Segmented curve (`Distinction ≥90%`, `Very Good 80–89%`, `Good 65–79%`, `Intervention <65%`).
- **Overdue Aging Breakdown:** Segmented aging buckets (`<30 Days`, `30–60 Days`, `>60 Days`).
- **Section Capacity & Faculty Utilization:** Workload distribution.

#### When NOT to Use
- Raw unaggregated tabular listings.

---

### Widget 4: Risk Alert & Decision Stream Widget (`RiskCenterCard`)

#### Purpose
Delivers a prioritized, actionable stream of operational blockers, critical warnings, and compliance alerts requiring administrator intervention.

#### Severity Tiers & Token Pairings
1. **`CRITICAL` (P0):** Immediate institutional blocker (e.g. >60-day overdue tuition, severe truancy spike, unassigned section).
   - Tokens: centrally defined semantic danger background, border and foreground.
   - Icon: `AlertCircle` with pulse badge.
2. **`WARNING` (P1):** Approaching deadline or anomaly (e.g. Day-close reconciliation pending, expiring teacher contract).
   - Tokens: centrally defined semantic warning background, border and foreground.
   - Icon: `AlertTriangle`.
3. **`INFO` (P2):** System advisory or upcoming milestone (e.g. Scheduled term exam in 3 days).
   - Tokens: centrally defined semantic info background, border and foreground.
   - Icon: `Info`.

#### Invariant Rule: Mandatory 1-Click Resolution CTA
Every risk alert item must include a direct call-to-action button (`actionUrl` + localized `actionLabel`) navigating the user to the exact administrative form or workspace to resolve the issue in one click.

---

### Widget 5: Executive Action Toolbar Widget (`ActionToolbar`)

#### Purpose
Provides quick command shortcuts, global quick search triggers (`Ctrl+K`), and high-frequency creation buttons.

#### Layout Rules
- Positioned in the page header row or top of the operational workspace.
- Secondary actions styled as `Button variant="outline" size="sm"`.
- Primary creation action styled as `Button variant="default" size="sm"`.

---

### Widget 6: Chronological Timeline Widget (`ActivityTimeline`)

#### Purpose
Renders an audit-backed, multi-domain chronological event stream (e.g., student admissions, payments, disciplinary notes, attendance check-ins).

#### Features
- Domain icon badges with color-coded dot connectors.
- Multi-domain filter pills (`ALL`, `ACADEMIC`, `ATTENDANCE`, `FINANCE`, `HEALTH`, `BEHAVIOR`, `ADMIN`).
- Timestamp formatting localized to Arabic/English.

---

### Widget 7: High-Density Data Table Widget (`DataTableWidget`)

#### Purpose
Presents large collections of tabular records with column sorting, filtering, selection, and batch operations.

#### Specifications
- Built on `@tanstack/react-table` with virtualization for datasets >100 rows.
- Sticky headers and optional pinned action columns.
- Server-side pagination and debounced query execution.

---

## 3. Widget Usage Matrix & Rules

| Widget Name | Target Cognitive Goal | Max Items / Series | Required Props | Error Fallback |
|---|---|---|---|---|
| **KPI Summary** | Instant situational awareness | 1 Metric + 1 Delta | `title`, `value`, `delta`, `icon` | Skeletons & placeholder `—` |
| **Trend & Velocity** | Historical pattern evaluation | 3 Series, 12 intervals | `data`, `xAxisKey`, `seriesKeys` | Empty chart placeholder |
| **Intelligence** | Synthesis & risk classification | 4–6 Segments / Dimensions | `breakdown`, `distribution` | Muted notice box |
| **Risk Alert Stream** | Decision-making & resolution | 5 Alerts (Scroll on overflow) | `alerts[]`, `actionUrl`, `severity` | "All Systems Nominal" badge |
| **Action Toolbar** | Rapid command execution | 4 Action Buttons | `actions[]`, `primaryAction` | Hidden when empty |
| **Timeline** | Audit trail & event context | 20 items / page | `events[]`, `categories[]` | "No recent activity recorded" |
| **Data Table** | Bulk review & management | 25–50 rows / page | `columns`, `data`, `pagination` | Empty state with CTA |

---

## 4. Layout Architecture, Grids & Responsive Rules

### 1. The 12-Column Grid Rhythm
All dashboards follow a standardized top-to-bottom layout structure:

```
+----------------------------------------------------------------------------------------------------+
| 1. Executive Context & Action Header                                                               |
+----------------------------------------------------------------------------------------------------+
| 2. Risk & Action Decision Stream (If critical/warning alerts present)                             |
+----------------------------------------------------------------------------------------------------+
| 3. High-Velocity KPI Overview (4 Columns on Desktop, 2 on Tablet, 1 on Mobile)                    |
+----------------------------------------------------------------------------------------------------+
| 4. Strategic Intelligence Grid (2 Equal Columns: Financial Velocity + Academic Distribution)       |
+----------------------------------------------------------------------------------------------------+
| 5. Operations & Scheduling Grid (2/3 Calendar/Table + 1/3 Telemetry Sidebar)                       |
+----------------------------------------------------------------------------------------------------+
```

### 2. Responsive Breakpoints
- **Desktop (`lg` / `≥1024px`):** 4-column KPI grid, 2-column intelligence cards, 2:1 split calendar and operational sidebar.
- **Tablet (`sm`–`md` / `640px`–`1023px`): 2-column KPI grid, stacked intelligence cards, full-width calendar.
- **Mobile (`<640px`):** 1-column vertical stack, simplified charts, horizontally scrolling action pills.

### 3. Bidirectional (RTL / LTR) Symmetry
- Modern Standard Arabic (RTL) is the primary first-class language.
- Strictly use CSS Logical Utilities (`ms-*`, `me-*`, `ps-*`, `pe-*`, `start-*`, `end-*`).
- Chevron and navigational arrow icons must automatically flip direction: `rtl:rotate-180`.
- Chart Y-axes and tooltip anchors must mirror accurately to match reading direction.

---

## 5. UX Lifecycle & State Protocols

### 1. Skeleton Loading Protocol
- Never display full-screen blocking spinners that hijack the entire UI.
- Every widget must render its own localized skeleton layout (`animate-pulse bg-surface-tertiary rounded-xl`) mirroring its final dimensions.

### 2. Empty State Protocol
Every widget encountering zero records must render a standardized empty state:
- Soft dashed border (`border border-dashed border-border-light bg-surface-secondary/50 rounded-2xl`).
- Contextual icon + localized descriptive message.
- Optional primary action button to seed data (e.g. "Create First Exam", "Issue Tuition Invoice").

### 3. Isolated Error Boundary Protocol
- An API failure in one domain (e.g., Attendance) must **never** crash or blank the entire dashboard.
- Failed widgets must render an isolated error card with a retry button (`refetch()`), allowing unaffected widgets (Finance, Academics) to continue operating smoothly.

---

## 6. Dashboard Hierarchy

```
                                  [ Level 1: Executive Cockpit ]
                                (School Owner, Principal, Board)
                                                │
                 ┌──────────────────────────────┼──────────────────────────────┐
                 │                              │                              │
     [ Level 2: Academics ]          [ Level 2: Finance ]           [ Level 2: Operations ]
    (Head of Academics, Deans)     (Finance Director, Bursar)      (HR, Transport, Clinic)
                 │                              │                              │
                 ▼                              ▼                              ▼
     [ Level 3: Workspaces ]        [ Level 3: Workspaces ]        [ Level 3: Workspaces ]
   - Lightning Gradebook          - Tuition 1-Click Checkout     - Bus Telematics Kiosk
   - Student 360 Workspace        - Day-Close Reconciliation     - NFC Gate Check-in
   - Timetable Scheduler          - General Ledger Journals      - Clinic Incident Log
```

### Hierarchy Rules:
1. **Level 1 (Executive Cockpit):** Multi-domain cross-cutting health, strategic revenue velocity, macro-GPA, institution-wide risk stream.
2. **Level 2 (Department Dashboards):** Deep operational control rooms focused on a single domain pillar.
3. **Level 3 (Operational Workspaces):** Focused, keyboard-first task execution tools designed for zero-latency daily work.

---

## 7. Multi-Tenant & Role Permission Matrix

| Role | Financial Intelligence | Academic Intelligence | Operational Telemetry | Risk Action Stream | Data Scoping |
|---|---|---|---|---|---|
| **Owner / Board** | Full Access (Unmasked) | Full Institution | Full Campus | Full Strategic Stream | Entire School / Multi-Branch |
| **Principal** | High-Level Summaries | Full Institution | Full Campus | Full Operational Stream | Current School Tenant |
| **Academic Manager** | Masked (`••••••`) | Full Depth & Edit | Section Capacities | Academic & Attendance Risks | Academic Domain Only |
| **Accountant / Bursar** | Full Ledger & Aging | Masked (`••••••`) | Fee Invoicing & Receipts | Financial & Day-Close Risks | Financial Domain Only |
| **Teacher** | Masked (`••••••`) | Assigned Classes Only | Classroom Schedule | Classroom Truancy & Grades | Assigned Students/Classes |
| **Parent** | Student Account Only | Child Records Only | Bus Boarding Times | Personal Invoice & Grade Alerts | Linked Children Only |

### Financial Masking Standard
When a non-financial persona accesses a dashboard displaying financial metrics, the backend and frontend must enforce:
- `isMasked: true` in API response DTOs.
- Render masked placeholder `••••••` with localized badge: `"Financial metrics masked for non-finance role"`.

---

## 8. Codebase Audit & Component Consolidation

### Current State Audit
An audit of existing dashboard surfaces revealed several isolated UI patterns that have now been standardized:

```
========================================================================================================
SURFACE               PREVIOUS IMPLEMENTATION                    CONSOLIDATION TARGET
========================================================================================================
Student 360           Custom StudentAlertsBanner.tsx             Standardized `ExecutiveRiskCenter`
                      Custom StudentIntelligenceRadar.tsx        Standardized `IntelligenceCard`
                      Custom TimelineTab.tsx                     Standardized `ActivityTimeline`
                      Custom FamilySiblingsCard.tsx              Standardized `IntelligenceCard`

Executive Dashboard   StatsOverview.tsx                          Standardized `KpiCard` Grid
                      FinancialIntelligenceCard.tsx              Standardized `IntelligenceCard`
                      AcademicIntelligenceCard.tsx               Standardized `IntelligenceCard`
                      OperationalTelemetryCard.tsx               Standardized `IntelligenceCard`
                      ExecutiveRiskCenter.tsx                    Standardized `ExecutiveRiskCenter`
========================================================================================================
```

### Consolidation Action Plan for Future Dashboards
1. **Move Shared Widget Primitives:** Consolidate UI primitives under `@/components/dashboard/` so all departmental dashboards (`/admin/fees/dashboard`, `/admin/academics/dashboard`) import the exact same card containers, chart shells, and risk items.
2. **Eliminate Ad-Hoc Badges:** Replace hand-crafted status pills with the unified token palette defined in Article 5 of the Constitution.
3. **Reuse Query Hooks:** Share base data aggregation patterns across `useExecutiveDashboard` and departmental hooks to maximize React Query cache hits.

---

## 9. Definition of Done for New Dashboards

Before any new dashboard or analytics workspace is approved into production:

- [ ] **Design Review:** Composed strictly from the 7 Canonical Widgets. Zero unapproved visual styles.
- [ ] **Role Masking:** Financial and confidential fields verified to mask correctly for non-authorized roles.
- [ ] **Bilingual Parity:** 100% Arabic and English translation keys defined; RTL layout tested with zero layout shift.
- [ ] **State Integrity:** Localized skeleton loaders, empty state with CTA, and widget-level error boundaries implemented.
- [ ] **Performance:** Load time <300ms p95; backend endpoints cached with appropriate TTL (`CacheModule`).
- [ ] **Automated Tests:** Unit tests covering multi-domain parallel aggregation, role masking, and risk alert logic.
