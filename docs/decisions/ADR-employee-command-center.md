# ADR: Employee Command Center & Workday Intelligence Platform

## Status
Accepted / In Implementation

## Context
School operations require continuous multi-role execution. While executive cockpits and intelligence engines highlight school-wide patterns, front-line staff (Teachers, Finance Officers, Counselors, Registrars) previously had to navigate disjointed sub-screens to discover pending work.
To improve staff operational efficiency and close the loop between risk detection and daily execution, we need a unified personal workday execution layer.

## Decision Drivers
1. **Zero UI Duplication (`ARCH-DASH-001`):** Must not create duplicate dashboard screens. Must reuse canonical components (`KpiCard`, `RiskCenterCard`, `IntelligenceCard`, `ActionToolbar`, `ActivityTimeline`, `DataTableWidget`).
2. **Unified Personal Execution Layer:** Provide one queryable endpoint (`GET /employee/workspace`) aggregating all persona-relevant work queues into `Today: Critical`, `Due Today`, `Upcoming`, and `Completed`.
3. **Smart Priority Ranking:** Compute transparent priority scores (0–100) combining severity, SLA urgency, business impact, and historical success likelihood.
4. **Closed-Loop Feedback Integration:** Ensure completed employee tasks directly trigger `InterventionOutcomeService` to measure metric deltas and enrich the continuous learning dataset.
5. **Multi-Tenant Isolation & Role Scoping:** Enforce `schoolId` boundaries, user-level task filtering, and financial masking.

## Architectural Design
1. **Backend Subsystem (`src/modules/platform/employee-command/`):**
   - `EmployeeWorkQueueService`: Orchestrates live operational tasks and assigned interventions into structured buckets.
   - `PriorityScoringService`: Pure algorithmic priority ranking engine (0–100).
   - `DailyBriefService`: Persona-aware bilingual daily morning briefings.
   - `WorkloadAnalyticsService`: Computes workload telemetry and workday completion progress.
   - `EmployeeCommandController`: Exposes endpoints under `/employee/*`.
2. **Frontend Subsystem (`school-dashboard`):**
   - Reusable `EmployeeCommandCenter` component powering `/teacher`, `/admin`, and `/staff`.
   - React Query hooks in `use-employee-command.ts`.
   - Full bilingual RTL/LTR parity with Zero Layout Shift.

## Consequences
- Eliminates context-switching for staff across 5+ disconnected views.
- Accelerates SLA response times across tuition collection, grade entries, and attendance reconciliation.
- Unifies execution telemetry into the Q3 machine learning foundation.
