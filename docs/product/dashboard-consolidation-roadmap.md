# Smart School Platform — Dashboard Consolidation Roadmap

**Document Identifier:** ROADMAP-DASH-001  
**Status:** Canonical Living Execution Document  
**Authority:** Smart School Constitution (CONST-001) & Dashboard Design System (ARCH-DASH-001)  
**Target Repository:** `school-dashboard` (Next.js 16 App Router) & `nestjs-school-api-v1`

---

## 1. Executive Summary

This roadmap defines the prioritization, architecture, and phased execution plan for unifying all dashboard surfaces, reporting views, and operational task centers across the Smart School System under the **7 Canonical Dashboard Widgets** (`@/components/dashboard/*`).

```
+----------------------------------------------------------------------------------------------------+
|                                    CONSOLIDATION TIMELINE                                          |
|                                                                                                    |
|  [P0: COMPLETED] Foundation Primitives, Executive Cockpit, Student 360 & ListKpiBar Bridge        |
|  [P1: ACTIVE]    Parent Portal Multi-Child Cockpit, Teacher Classroom Hub, Transport Telematics   |
|  [P2: FUTURE]    AI Predictive At-Risk Radar, Custom Widget Reordering, Multi-Branch Federation   |
+----------------------------------------------------------------------------------------------------+
```

---

## 2. Prioritized Consolidation Backlog

### 🟢 Priority P0: Critical Foundation & Executive Workspaces (COMPLETED)

#### 1. Foundation Component Primitive Layer
- **Problem:** Absence of reusable canonical dashboard widgets led to fragmented card borders, duplicate skeleton code, and disparate risk alert pills.
- **Business Impact:** Visual inconsistency, increased cognitive load, and elevated UI maintenance costs.
- **Solution:** Implemented the 7 foundation widgets under `src/components/dashboard/` (`KpiCard`, `TrendCard`, `IntelligenceCard`, `RiskCenterCard`, `ActionToolbar`, `ActivityTimeline`, `DataTableWidget`).
- **Affected Files:**
  - `src/components/dashboard/KpiCard.tsx`
  - `src/components/dashboard/TrendCard.tsx`
  - `src/components/dashboard/IntelligenceCard.tsx`
  - `src/components/dashboard/RiskCenterCard.tsx`
  - `src/components/dashboard/ActionToolbar.tsx`
  - `src/components/dashboard/ActivityTimeline.tsx`
  - `src/components/dashboard/DataTableWidget.tsx`
  - `src/components/dashboard/index.ts`

#### 2. Executive Dashboard Cockpit Refactoring
- **Problem:** Legacy dashboard displayed static counts without decision stream or aging analytics.
- **Business Impact:** School principals and owners could not immediately identify institutional blockers.
- **Solution:** Upgraded `/admin/dashboard` to consume the 7 canonical widgets with role-based financial masking and 1-click CTA decision streams.
- **Affected Files:**
  - `src/features/dashboard/components/ExecutiveHeader.tsx`
  - `src/features/dashboard/components/StatsOverview.tsx`
  - `src/features/dashboard/components/FinancialIntelligenceCard.tsx`
  - `src/features/dashboard/components/AcademicIntelligenceCard.tsx`
  - `src/features/dashboard/components/OperationalTelemetryCard.tsx`
  - `src/features/dashboard/components/ExecutiveRiskCenter.tsx`
  - `src/features/dashboard/components/DashboardPage.tsx`

#### 3. Student 360 Intelligence Refactoring
- **Problem:** Student 360 workspace used isolated alert containers and custom timeline list items.
- **Business Impact:** Disconnected design patterns across student and executive intelligence surfaces.
- **Solution:** Refactored `StudentAlertsBanner`, `StudentIntelligenceRadar`, and `TimelineTab` to wrap canonical dashboard primitives.
- **Affected Files:**
  - `src/features/students/components/student-360/StudentAlertsBanner.tsx`
  - `src/features/students/components/student-360/StudentIntelligenceRadar.tsx`
  - `src/features/students/components/student-360/tabs/TimelineTab.tsx`

#### 4. Reports & List KPI Bar Unification Bridge
- **Problem:** 46 list and reporting pages rendered custom card skeletons and ad-hoc status colors.
- **Business Impact:** Divergence between administrative listings and primary dashboard surfaces.
- **Solution:** Refactored `ListKpiBar.tsx` to bridge directly into `KpiCard`, instantly upgrading 46 pages to the unified design system without breaking backward compatibility.
- **Affected Files:**
  - `src/components/ui/kpi/ListKpiBar.tsx`

#### 5. Parent Portal Multi-Child Decision Cockpit
- **Problem:** Parent portal overview used plain card lists without unified child health indicators or 1-click payment triggers.
- **Business Impact:** Parents took longer to identify pending tuition invoices or attendance alerts for their children.
- **Solution:** Migrated `/parent/dashboard` to consume canonical `KpiCard`, `RiskCenterCard`, `ActionToolbar`, and child health widgets with multi-child scoping.
- **Affected Files:**
  - `src/app/[locale]/parent/dashboard/page.tsx`

#### 6. Teacher Classroom & Schedule Cockpit
- **Problem:** Teacher dashboard used duplicate local cards and unstandardized quick link buttons.
- **Business Impact:** Disjointed workflow for daily attendance, grading queues, and homework tracking.
- **Solution:** Migrated `/teacher/dashboard` to consume canonical `ActionToolbar`, `KpiCard`, `RiskCenterCard`, and `IntelligenceCard` for grading queue and exam schedules.
- **Affected Files:**
  - `src/app/[locale]/teacher/dashboard/page.tsx`

#### 7. Super Admin Platform Dashboard
- **Problem:** Super admin dashboard used hardcoded card background styles.
- **Business Impact:** Inconsistent telemetry visualization for platform-wide multi-tenant oversight.
- **Solution:** Migrated `/super-admin/dashboard` to consume canonical `KpiCard`.
- **Affected Files:**
  - `src/app/[locale]/super-admin/dashboard/page.tsx`

---

### 🟡 Priority P1: Transport Telematics & Departmental Analytics (Active)

#### 1. Bus Transport & Edge Telematics Hub
- **Problem:** Transport overview lacks real-time boarding velocity and route milestone indicators.
- **Business Impact:** Transport supervisors lack rapid visibility into bus delays or missing sleep-check verifications.
- **Recommended Solution:**
  - Embed `TrendCard` for live bus route completion.
  - Embed `RiskCenterCard` for missed boarding scans or sleep-check violations.
- **Affected Files:**
  - `src/app/[locale]/admin/transport/page.tsx`
  - `src/features/transport/components/*`

---

### 🔵 Priority P2: Advanced Intelligence & Enterprise Scaling (Future Evolution)

#### 1. AI Predictive Student At-Risk Radar Integration
- **Problem:** Current academic and attendance risks are rule-based rather than predictive.
- **Business Impact:** Intervention occurs after grades drop rather than proactively.
- **Recommended Solution:**
  - Expand `IntelligenceCard` to include ML classifier predictions and recommended educational interventions.
- **Affected Files:**
  - `src/features/students/components/student-360/*`
  - `nestjs-school-api-v1/src/modules/academics/*`

#### 2. Multi-Branch HQ Federation Executive Cockpit
- **Problem:** School chains and enterprise educational groups need consolidated cross-campus analytics.
- **Business Impact:** Multi-school owners must log in to individual tenant portals.
- **Recommended Solution:**
  - Build Multi-School Federation Cockpit using `DataTableWidget` and aggregated `TrendCard` comparison series across campuses.
- **Affected Files:**
  - `src/app/[locale]/super-admin/federation/*`
  - `src/features/federation/*`

---

## 3. Consolidation Checklist & Governance Gate

For every subsequent dashboard migration:
- [ ] Must use only the 7 foundation widgets from `@/components/dashboard/`.
- [ ] No hardcoded colors or unapproved card container CSS.
- [ ] Verify 100% Arabic (RTL) and English (LTR) parity with zero layout shifts.
- [ ] Verify role-based metric masking for non-finance users.
- [ ] Run verification commands: `npm run check:i18n`, `npm run check:nav`, `npx tsc --noEmit`.
