# Feature Specification: Smart School Operational Intelligence Center

**Status:** Approved  
**Target Milestone:** Q1-M3  
**Feature Owner:** Senior Product Architect & COO Advisor  
**Related Epic:** Enterprise Intelligence & Executive Operations  

---

## 1. Business Problem & Motivation

### 1.1 User Story Framing (Mandatory — Constitution Article 19)
- **As a** School Owner, Principal, or Chief Operating Officer
- **I want** a unified operational intelligence command center that synthesizes cross-domain signals (Finance, Academics, Attendance, Family Relationships, and Facility Operations) into prioritized actionable decisions and a daily executive morning brief
- **So that** every morning I can instantly answer *"Where should I focus today?"*, preempting financial delinquency, addressing student academic and truancy risks, seizing enrollment opportunities, and eliminating operational bottlenecks without navigating across dozens of disconnected screens.

### 1.2 The Real School Problem
Modern school leaders are overwhelmed by fragmented raw data across multiple subsystems:
1. Finance teams know about aging tuition debts, but academic leaders don't know that those debts belong to families with multiple at-risk students.
2. Attendance officers spot truancy patterns in isolation, unaware that a sudden absence drop in Grade 8 correlates with a specific subject failure or transport route delay.
3. Admissions and registrar teams miss sibling enrollment opportunities because family relationships aren't proactively surfaced.
4. Principals spend the first hour of every school day manually opening 6+ dashboards to determine daily priorities.

### 1.3 Target Personas
- **School Owner & Board Members:** High-level executive pulse, revenue risk posture, multi-branch VIP family health.
- **Principal & Vice Principals:** Actionable daily priorities (truancy clusters, academic interventions, teacher absences, sibling opportunities).
- **Finance Manager / Bursar:** Aging receivables, collection velocity bottlenecks, and automated sibling discount verifications.

### 1.4 Business Value
- **Operational Value:** Reduces executive morning triage time from 45 minutes to 30 seconds.
- **Financial Value:** Accelerates delinquent tuition recovery by proactively surfacing households with >60d overdue balances.
- **Pedagogical & Retention Value:** Reduces student dropouts and failure rates by uniting academic and attendance risk alerts.

---

## 2. Core Architectural Capabilities

```text
+-----------------------------------------------------------------------------------+
|                        CROSS-DOMAIN OPERATIONAL SIGNALS                           |
|  [Student Domain]   [Family Domain]   [Finance Ledger]   [Campus Telematics/Logs] |
+-----------------------------------------+-----------------------------------------+
                                          |
                                          v
+-----------------------------------------------------------------------------------+
|                     OPERATIONAL RISK & INTELLIGENCE ENGINE                        |
|   - Multi-tenant Signal Aggregator      - Priority Scoring (1-100)                |
|   - Anomaly & Trend Detection           - Daily Executive Brief Synthesizer       |
+-----------------------------------------+-----------------------------------------+
                                          |
                                          v
+-----------------------------------------------------------------------------------+
|                            AI READINESS SIGNAL LAYER                              |
|           IntelligenceSignal { entityType, entityId, signalType, severity }       |
+-----------------------------------------+-----------------------------------------+
                                          |
                                          v
+-----------------------------------------------------------------------------------+
|                           EXECUTIVE ACTION CENTER                                 |
|   🔴 Critical Action Queue  |  🟡 Warning Prioritization  |  🟢 Growth Opportunities|
+-----------------------------------------------------------------------------------+
```

### 2.1 Unified Operational Risk Engine (`OperationalRiskEngine`)
Aggregates cross-domain risk signals:
- **Student Risks:** Grade failures (<60%), chronic truancy (<80% or 3+ unexcused absences), behavioral incidents.
- **Family Risks:** Household overdue balances >60 days, multiple siblings with simultaneous academic/attendance drops, missing legal documentation.
- **Finance Risks:** Tuition collection velocity drops, unapplied sibling discounts, significant invoice balance aging.
- **Operational Risks:** Classes with zero attendance recorded by 9:00 AM, classroom capacity anomalies (>35 or <10 students), missing timetable assignments.

### 2.2 Executive Action Center / Priority Queue
Powered strictly by the canonical [`RiskCenterCard`](file:///e:/Web/Projects/full%20projects/school-system/school-dashboard/src/components/dashboard/RiskCenterCard.tsx), categorized into:
- 🔴 **Critical Actions:** Require immediate administrative resolution today (e.g. 15 families overdue >60 days, student truancy crises).
- 🟡 **Warning Items:** Require scheduled monitoring this week (e.g. Grade 7 attendance dropped 8%, pending placement).
- 🟢 **Opportunities:** Growth and efficiency catalysts (e.g. 12 multi-child families eligible for sibling discounts/enrollment).

### 2.3 AI Readiness Layer (`IntelligenceSignal`)
A clean, strongly typed signal abstraction ready for future supervised ML classifiers and LLM narrative agents without over-engineering now:
```typescript
export interface IntelligenceSignal {
  id: string;
  entityType: 'STUDENT' | 'FAMILY' | 'CLASS' | 'GRADE_LEVEL' | 'FINANCE' | 'FACILITY';
  entityId: string;
  signalType: string;
  severity: 'CRITICAL' | 'WARNING' | 'INFO' | 'OPPORTUNITY';
  confidence: number; // 0.0 - 1.0
  title: string;
  message: string;
  metadata?: Record<string, any>;
  createdAt: string;
}
```

### 2.4 Daily Executive Brief
A concise, structured executive summary automatically generated in Arabic and English:
- **Greeting & Overall Posture:** Dynamic status (e.g. "Good morning Principal. Campus health is strong with 2 items requiring attention.")
- **Domain Summaries:** Quick highlights across Finance, Academics, Attendance, and Family VIPs.

---

## 3. UX & Design Requirements (ARCH-DASH-001)

- **Zero UI Duplication:** Strictly reuses canonical dashboard components: `KpiCard`, `RiskCenterCard`, `IntelligenceCard`, `ActivityTimeline`, `ActionToolbar`.
- **Bidirectional Parity:** 100% Arabic (RTL) and English (LTR) layout stability.
- **Responsiveness:** Flawless rendering from mobile viewports (390×844) to 4K executive displays.

---

## 4. API Specification

**Endpoint:** `GET /dashboard/intelligence`  
**Auth:** `@Auth({ schoolScoped: true })`  

**Response Structure:**
```typescript
export interface OperationalIntelligenceResponse {
  summary: {
    criticalCount: number;
    warningCount: number;
    opportunityCount: number;
    campusHealthScore: number; // 0-100
  };
  dailyBrief: {
    greeting: string;
    greetingAr?: string;
    headline: string;
    headlineAr?: string;
    financial: { status: string; highlight: string; highlightAr?: string };
    academic: { status: string; highlight: string; highlightAr?: string };
    attendance: { status: string; highlight: string; highlightAr?: string };
    family: { status: string; highlight: string; highlightAr?: string };
  };
  risks: Array<{
    id: string;
    domain: 'FINANCE' | 'ACADEMIC' | 'ATTENDANCE' | 'OPERATIONS' | 'FAMILY';
    severity: 'CRITICAL' | 'WARNING' | 'INFO';
    title: string;
    titleAr?: string;
    message: string;
    messageAr?: string;
    actionLabel: string;
    actionLabelAr?: string;
    actionUrl: string;
  }>;
  opportunities: Array<{
    id: string;
    domain: string;
    title: string;
    titleAr?: string;
    message: string;
    messageAr?: string;
    actionLabel: string;
    actionLabelAr?: string;
    actionUrl: string;
  }>;
  signals: IntelligenceSignal[];
}
```

---

## 5. Quality & Verification Gates
1. **Backend Unit Tests:** `npm test -- operational-intelligence.service.spec.ts`
2. **Backend Compilation:** `npm run build` (`nest build`)
3. **Frontend Typechecks:** `npx tsc --noEmit`
4. **i18n & Navigation Route Validation:** `npm run check:i18n` and `npm run check:nav`
