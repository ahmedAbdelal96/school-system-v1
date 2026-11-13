# ADR-20260927-006: Operational Intelligence Center & Risk Engine Architecture

**Status:** Accepted  
**Date:** 2026-09-27  
**Author:** Senior Product Architect & Full-Stack Engineer  
**Context:** Smart School Platform — Platform & Enterprise Operations  

---

## 1. Context and Problem Statement

As the Smart School platform evolved to include Student 360, Family 360, Sibling Policies, Lightning Gradebook, and Double-Entry Ledger FinTech, executive users (Owners, Principals, COOs) faced information fragmentation. While domain dashboards provided granular telemetry, there was no cross-domain engine prioritizing where leadership should focus attention each morning.

A unified operational intelligence layer was needed that:
1. Synthesizes cross-domain signals without creating yet another dashboard.
2. Prioritizes daily administrative actions into a unified queue (Critical, Warning, Opportunity).
3. Establishes a standardized `IntelligenceSignal` abstraction ready for future supervised AI models.

---

## 2. Decision

We establish the **Smart School Operational Intelligence Center** architecture:

```text
                  +-------------------------------+
                  | OperationalIntelligenceService|
                  +---------------+---------------+
                                  |
            +---------------------+---------------------+
            |                                           |
    +-------v-------+                           +-------v-------+
    |OperationalRisk|                           | AI Readiness  |
    |    Engine     |                           | Signal Layer  |
    +-------+-------+                           +-------+-------+
            |                                           |
    +-------v-------+                           +-------v-------+
    | Executive Risk|                           |Daily Executive|
    |  Action Queue |                           | Morning Brief |
    +---------------+                           +---------------+
```

### 2.1 Unified Risk Engine & Prioritization
- **Multi-Domain Signal Ingest:** Concurrently inspects student attendance rates, academic failures, family delinquent receivables (>60d), sibling discount opportunities, and classroom capacities.
- **Priority Scoring:** Normalizes severity into `CRITICAL` (score >= 80), `WARNING` (score >= 50), `INFO`, and `OPPORTUNITY`.

### 2.2 Strict UI Reuse (ARCH-DASH-001)
- The intelligence layer feeds directly into the **Executive Dashboard** (`/dashboard`) via canonical `RiskCenterCard` and `ExecutiveHeader` without introducing duplicate card layouts or uncontrolled widgets.

### 2.3 AI Readiness Layer (`IntelligenceSignal`)
- Establishes a standardized entity-signal contract (`entityType`, `entityId`, `signalType`, `severity`, `confidence`, `metadata`, `createdAt`).
- Provides clean ingestion hooks for future ML classifiers and LLM report generators (Milestone Q3).

---

## 3. Security & Multi-Tenancy

- **Strict Tenant Scoping:** All signal queries enforce `@Auth({ schoolScoped: true })` and `schoolId` indexing.
- **Role Masking:** Financial risk metrics and delinquent amounts are masked for pedagogical roles (`TEACHER`).

---

## 4. Consequences & Benefits

- **Zero UI Duplication:** Fully complies with the Zero UI Duplication Law.
- **Immediate Executive Utility:** Delivers a concrete daily answer to *"Where should I focus today?"*.
- **Future AI Extensibility:** Clean transition path to Milestone Q3 predictive intelligence.
