# ADR: Operational Governance & Workflow Audit Intelligence Platform

## Status
Accepted / In Implementation

## Context
As the Smart School Platform automates cross-domain operational intelligence, interventions, and personal employee work queues, institutional governance requires a unified audit trail.
School leadership, auditors, and regulators require full transparency into who performed actions, why decisions were made, whether SLAs were satisfied, and what outcomes were achieved.

## Decision Drivers
1. **Zero UI Duplication (`ARCH-DASH-001`):** Must reuse canonical dashboard components (`KpiCard`, `IntelligenceCard`, `RiskCenterCard`, `ActivityTimeline`, `DataTableWidget`) without creating detached screens.
2. **Unified Immutable Event Ledger:** Provide a unified queryable ledger (`OperationalEventService`) capturing lifecycle state transitions across Students, Families, Invoices, Tasks, and Staff.
3. **Deterministic SLA Governance:** Formulate automated SLA compliance scoring (0–100) per department and role based on elapsed time vs. SLA thresholds.
4. **Decision Context Traceability:** Couple actions with rationale, approval trails, and post-action verification metrics.
5. **Intelligent Audit Search:** Enable staff and leadership to search governance events using natural keywords via REST API and Omnibox.
6. **Strict Multi-Tenancy & Financial Masking:** Enforce `schoolId` boundaries and mask sensitive financial values for non-authorized roles.

## Architectural Design
1. **Backend Subsystem (`src/modules/platform/operational-governance/`):**
   - `OperationalEventService`: Core immutable ledger service recording and querying operational events.
   - `SLAComplianceService`: Evaluates response speeds, SLA adherence, and departmental compliance scores.
   - `DecisionContextService`: Captures pre-action context, justifications, and post-action impact.
   - `GovernanceReportService`: Generates operational compliance and financial governance audit packages.
   - `AuditSearchService`: Search engine for governance inquiries and historical entity traces.
   - `OperationalGovernanceController`: REST endpoints under `/governance/*`.
2. **Frontend Subsystem (`school-dashboard`):**
   - `GovernanceTimeline`: Reusable timeline component built on canonical `ActivityTimeline`.
   - React Query hooks in `use-governance.ts`.
   - Full bilingual RTL/LTR parity with Zero Layout Shift.

## Consequences
- Guarantees full auditability and institutional memory for school boards and ministry inspections.
- Provides immediate insight into departmental bottlenecks and SLA compliance trends.
- Strengthens financial governance without breaking double-entry ledger rules.
