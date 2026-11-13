# Feature PRD: Operational Governance & Workflow Audit Intelligence Platform

## 1. Executive Summary & Problem Statement
The Smart School Platform features continuous intelligence synthesis (`Operational Intelligence Center`), workflow task orchestration (`InterventionEngineService`), and personal employee workday execution (`EmployeeWorkQueueService`).

However, institutional accountability, regulatory compliance, and senior leadership oversight require answering:
> **"What happened, who changed it, why did it happen, and was the decision effective?"**

The **Operational Governance & Workflow Audit Intelligence Platform** establishes the institutional memory and immutable governance backbone by:
1. Logging all operational state transitions in a unified immutable **Operational Event Ledger**.
2. Monitoring SLA compliance across departments and staff with deterministic **SLA Scores (0–100)**.
3. Recording **Decision Context** (before metrics, reasoning, approvals, and post-action outcome verification).
4. Providing a natural-language **Audit Search Engine** integrated with the Omnibox.
5. Generating auditable **Operational Compliance** and **Financial Governance Reports**.

---

## 2. Business Objectives & Core Principles
- **Institutional Memory & Non-Repudiation:** Record who made every operational change, when, and with what justification.
- **Zero UI Duplication (`ARCH-DASH-001`):** Extend existing intelligence cockpits and reuse canonical design system components (`KpiCard`, `IntelligenceCard`, `RiskCenterCard`, `ActivityTimeline`, `DataTableWidget`).
- **SLA Governance & Accountability:** Identify departmental bottlenecks and average response delays before they trigger operational failures.
- **Double-Entry Financial Integrity:** Enforce financial audit trails without breaking balanced ledger journal rules.

---

## 3. Detailed Specifications

### A. Unified Operational Event Ledger (`OperationalEventService`)
Captures immutable operational lifecycle events:
`[RISK_DETECTED, TASK_CREATED, ASSIGNMENT_CHANGED, PRIORITY_CHANGED, SLA_MODIFIED, COMMENT_ADDED, ESCALATION_TRIGGERED, APPROVAL_GRANTED, ACTION_COMPLETED, OUTCOME_RECORDED]`

Event Schema:
```typescript
interface OperationalEvent {
  id: string;
  schoolId: string;
  entityType: 'STUDENT' | 'FAMILY' | 'TASK' | 'INTERVENTION' | 'FINANCE' | 'EMPLOYEE' | 'COMPLAINT';
  entityId: string;
  eventType: string;
  actorId: string;
  actorName?: string;
  actorRole: string;
  previousState: any;
  newState: any;
  reason?: string;
  metadata?: Record<string, any>;
  createdAt: string;
}
```

### B. SLA Governance Engine (`SLAComplianceService`)
- Measures: Created Time $\rightarrow$ Assigned Time $\rightarrow$ Started Time $\rightarrow$ Completed Time $\rightarrow$ Escalated Time.
- Calculates:
  - Department SLA Compliance %
  - Role-level SLA score (0–100)
  - Escalation rate & SLA violation alerts

### C. Decision Context & Intelligence Service (`DecisionContextService`)
Records pre-decision risk posture, explicit decision rationale, approving supervisor, and post-action outcome validation.

### D. Audit Search Engine (`AuditSearchService`)
Answers natural operational inquiries:
- *"Why was invoice #1024 adjusted?"*
- *"Who escalated student Tariq to the principal?"*
- *"When did chronic attendance risk begin for Class 5-A?"*
- *"Who approved the 20% sibling discount on Family Al-Mansoor?"*

### E. Compliance & Governance Reports (`GovernanceReportService`)
1. **Operational Compliance Report:** Overall SLA compliance %, average resolution velocity, escalation breakdown, department performance.
2. **Financial Governance Report:** Sibling policy waivers, invoice adjustments, cash drawer reconciliation audit, ledger balance check.

---

## 4. API Endpoints

- `GET /governance/events` &mdash; Query immutable operational event stream with entity/domain filters.
- `GET /governance/sla` &mdash; Query department and role SLA compliance analytics.
- `GET /governance/reports` &mdash; Generate operational compliance and financial governance reports.
- `GET /governance/search` &mdash; Natural language & keyword audit search.
- `GET /governance/entity/:id/history` &mdash; Chronological lifecycle trace of any specific entity.

---

## 5. Security, Privacy & Multi-Tenancy
- Strict `schoolId` multi-tenant boundaries.
- Immutable event records (no update or delete operations on ledger events).
- Role-based data access and financial masking for unauthorized personas.
