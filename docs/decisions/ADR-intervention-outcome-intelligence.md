# ADR: Intervention Outcome Intelligence & Continuous Learning Engine

## Status
Accepted / In Implementation

## Context
Following the implementation of the `InterventionEngineService`, the Smart School Platform automatically detects operational anomalies and orchestrates intervention workflows across Finance, Academics, Attendance, Complaints, and Operations.
However, closed-loop continuous improvement requires measuring whether interventions actually produced positive outcomes, evaluating response speeds, assessing employee execution, calculating predictive success probabilities, and creating training datasets for Q3 AI models.

## Decision Drivers
1. **Zero UI Duplication (`ARCH-DASH-001`):** Must reuse canonical dashboard components (`RiskCenterCard`, `IntelligenceCard`, `ActivityTimeline`, `DataTableWidget`) without creating disconnected screens.
2. **Deterministic Metric Scoring:** Intervention Effectiveness Score (0–100) must combine risk reduction delta, response speed, and resolution quality in a transparent, auditable formula.
3. **Continuous Intelligence Feedback:** Past outcome data must immediately enrich `IntelligenceSignal` so future alerts display historical success probabilities and proven recommendations.
4. **AI Foundation Readiness:** Clean tabular/JSON schemas without PII to train future supervised ML models in Milestone Q3.
5. **Strict Multi-Tenancy & Data Masking:** Maintain `schoolId` boundary isolation and mask sensitive financial deltas for non-finance roles.

## Architectural Design
1. **Backend Subsystem (`platform/dashboard/services`):**
   - `OutcomeCalculator`: Pure computational service calculating metric deltas, score formulas, and classification heuristics.
   - `InterventionOutcomeService`: Manages outcome lifecycles, aggregates employee performance, and updates signal intelligence.
   - `LearningDatasetBuilder`: Normalizes intervention telemetry into AI-ready training records.
   - `IntelligenceOutcomeController`: REST endpoints under `/intelligence/interventions/*`.
2. **Frontend Layer (`school-dashboard`):**
   - Strongly typed interfaces in `src/types/intervention-outcome.ts`.
   - React Query hooks in `src/lib/api/hooks/use-dashboard.ts`.
   - Visual outcome & effectiveness indicators in canonical `RiskCenterCard` and `ExecutiveRiskCenter`.
   - Full bilingual support in English and Arabic with zero layout shift.

## Consequences
- Enables data-driven operational accountability across Counselor, Finance Officer, Principal, and Registrar roles.
- Establishes the exact dataset foundation needed for Milestone Q3 AI models without requiring external ML dependencies today.
- Provides immediate executive feedback on school improvement velocities.
