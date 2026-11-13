# Product Requirements Document (PRD) — Automated Intervention & Action Orchestration Engine

**Document ID:** `PRD-20260927-008`  
**Feature Name:** Automated Intervention & Action Orchestration Engine  
**Target Milestone:** Milestone Q1 (Operational Ergonomics & FinTech Acceleration)  
**Status:** In Progress / Active  
**Author:** Senior Product Architect, School COO Consultant, Enterprise Workflow Automation Architect  

---

## 1. Executive Summary & Business Objective

### Problem Statement:
Intelligence dashboards and risk alert centers effectively identify issues (financial delinquency, attendance truancy, academic drops, unresolved grievances), but without automated orchestration, these alerts remain passive observations that rely entirely on ad-hoc human memory. This creates execution bottlenecks, missed retention opportunities, and communication dropouts.

### Strategic Objective:
Build an intelligent action orchestration engine that translates every operational risk and intelligence signal into an executable, tracked intervention workflow:
> **"The system detected a problem. What should happen next, who is responsible, and by when?"**

### Quantifiable Target Outcomes:
1. **Reduce Mean Time to Resolution (MTTR):** Convert risk alerts into assigned tasks within seconds.
2. **Eliminate Operational Black Holes:** Guarantee 100% accountability with clear ownership (`Counselor`, `Finance Officer`, `Principal`, `Class Teacher`).
3. **Automate Guarded Communication:** Stage verified multi-channel outbox drafts (Email, SMS, WhatsApp, Push) without unapproved broadcast risk.
4. **Audit Full Intervention Trace:** Log chronological milestones (`RISK_DETECTED` -> `ACTION_CREATED` -> `ASSIGNED` -> `CONTACTED` -> `RESOLVED`) on the unified activity timeline.

---

## 2. Mandatory Constitutional Compliance & Architectural Laws

- **Constitution Article 19 (User Stories):** Clear value across Admin, Principal, Counselor, Finance Officer, and Parent personas.
- **Constitution Article 21 (Change Impact Analysis):** Evaluates modules, database relations, API schemas, security policies, and frontend rendering.
- **Design System Architecture (`ARCH-DASH-001`):** **Zero UI Duplication**. Does NOT create a detached dashboard; enriches the unified **Executive Risk Center** (`RiskCenterCard`), **Student 360**, and **Family 360** with actionable status queues.
- **Multi-Tenant Isolation (`SEC-001`):** Enforces strict `schoolId` database scoping and role-based permissions.

---

## 3. Core Feature Capabilities

### Feature 1: Intelligence Action Engine (`InterventionEngineService`)
Consumes `IntelligenceSignal` and produces structured intervention tasks:
- **Condition Matching:** Evaluates domain rules (Finance, Academic, Attendance, Complaints, VIP Retention).
- **Workflow Task Generation:** Defines concrete action type, assigned role, priority, and SLA deadline (e.g. 24h, 48h, 7d).
- **Lifecycle Tracking:** Manages state transitions (`NEW` -> `ASSIGNED` -> `IN_PROGRESS` -> `COMPLETED` -> `ESCALATED`).

### Feature 2: Automated Intervention Rules Matrix
1. **Family Delinquency & Disengagement:**
   - *Trigger:* Engagement Score $< 55$ AND Invoice overdue $> 60$ days.
   - *Action:* Create parent retention follow-up task assigned to Finance Manager + Counselor.
2. **Academic & Truancy Risk:**
   - *Trigger:* Student average $< 60\%$ OR Attendance $< 80\%$.
   - *Action:* Create counselor academic intervention task with 48-hour parent contact SLA.
3. **Unresolved Grievance Escalation:**
   - *Trigger:* Complaint unresolved $> 14$ days.
   - *Action:* Escalate directly to Principal with urgent priority.
4. **VIP Loyalty & Sibling Policy:**
   - *Trigger:* Multi-child household with high engagement missing sibling discounts.
   - *Action:* Administrative fee review task assigned to Admissions / Billing.

### Feature 3: Executive Action Queue (`RiskCenterCard` Upgrade)
Enriches the canonical `RiskCenterCard` with:
- Assigned owner/role badge (`Counselor`, `Finance`, `Principal`, `Teacher`).
- Deadline timer (e.g. `24 hours`, `48 hours`).
- Status lifecycle pills (`NEW`, `ASSIGNED`, `IN_PROGRESS`, `COMPLETED`, `ESCALATED`).
- 1-Click execution actions (`Complete`, `Assign`, `Escalate`).

### Feature 4: Guarded Communication Automation (Outbox Pattern)
Prepares structured communication drafts for Email, SMS, WhatsApp, and Push notifications via the Outbox Pattern (`outbox_events`). Tasks require explicit staff review before dispatch.

### Feature 5: Intervention Workflow Timeline (`ActivityTimeline`)
Expands the chronological audit trail to log every step of the resolution lifecycle.

---

## 4. Article 21 Change Impact Analysis

| Dimension | Impact Assessment |
| :--- | :--- |
| **Modules Affected** | `DashboardModule`, `ParentsModule`, `StudentsModule`, `NotificationsModule` |
| **Database Schema** | Non-destructive; utilizes existing `OutboxEvents`, `PrismaService`, and in-memory/cache orchestration models. |
| **API Layer** | Exposes `GET /intelligence/actions`, `POST /intelligence/actions/:id/complete`, `POST /intelligence/actions/:id/assign`, `POST /intelligence/actions/:id/escalate`. |
| **Frontend UI** | Upgrades `RiskCenterCard.tsx`, `ExecutiveRiskCenter.tsx`, `Family360Workspace.tsx`, and `Student360` with action queue execution. |
| **Security & Privacy** | Enforces `schoolId` multi-tenant scoping, role permission checks, and audit trails. |
