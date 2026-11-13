# Architectural Decision Record (ADR) — Automated Intervention & Action Orchestration Engine

**ADR ID:** `ADR-20260927-008`  
**Title:** Action Orchestration Architecture & Workflow Engine for Operational Intelligence  
**Status:** Accepted  
**Date:** 2026-09-27  
**Context:** Milestone Q1 / Feature 10  

---

## 1. Context & Problem Statement

The platform synthesizes cross-domain intelligence signals across students, families, accounting, and operations. However, intelligence without orchestrated workflow execution leads to uncoordinated, delayed administrative responses. We need an automated intervention engine that translates signals into assignable workflow tasks with SLA deadlines and multi-channel outbox staging while strictly adhering to `ARCH-DASH-001` (Zero UI Duplication).

---

## 2. Decision & Architecture

1. **`InterventionEngineService`:**
   - Evaluates automated intervention rules against incoming `IntelligenceSignal` objects.
   - Computes recommended actions, assigns default responsible roles (`Counselor`, `Finance Officer`, `Principal`, `Class Teacher`), priority, and SLA deadlines.
   - Maintains action state transitions: `NEW` -> `ASSIGNED` -> `IN_PROGRESS` -> `COMPLETED` -> `ESCALATED`.

2. **Guarded Multi-Channel Outbox Staging:**
   - Hooks into `OutboxService` to prepare staged communication drafts (Email, SMS, WhatsApp, Push) without sending uncontrolled auto-messages.

3. **Frontend Integration via Canonical Primitives:**
   - Upgrades `RiskCenterCard.tsx` and `ExecutiveRiskCenter.tsx` with action queue controls (assigned role, deadline badges, status selectors, and 1-click completion triggers).
   - Enriches `ActivityTimeline` with workflow lifecycle events (`ACTION_CREATED`, `EMPLOYEE_ASSIGNED`, `RESOLUTION_COMPLETED`).

---

## 3. Consequences & Benefits

- **Closed-Loop Execution:** Ensures every identified risk has a named owner and deadline.
- **Auditability:** Complete chronological event logs for governance and compliance.
- **Zero UI Duplication:** Leverages the existing dashboard component foundation layer.
