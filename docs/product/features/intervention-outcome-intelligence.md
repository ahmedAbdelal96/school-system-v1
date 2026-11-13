# Feature PRD: Intervention Outcome Intelligence & Continuous Learning Engine

## 1. Executive Summary & Problem Statement
The Smart School Platform generates real-time operational risks and orchestrates intervention workflows across Finance, Academics, Attendance, Complaints, and Operations. However, to achieve closed-loop institutional intelligence, the system must answer:
> **"After we took action, did the situation improve?"**

The **Intervention Outcome Intelligence & Continuous Learning Engine** bridges this gap by:
1. Measuring post-intervention metric deltas (before vs. after snapshots).
2. Classifying outcomes into discrete states (`SUCCESS`, `PARTIAL_SUCCESS`, `FAILED`, `NO_IMPACT`, `ESCALATED`).
3. Calculating an algorithmic **Intervention Effectiveness Score (0–100)** based on risk reduction %, response speed, and resolution quality.
4. Analyzing staff & role performance (Counselor, Finance Officer, Principal, Registrar) on speed, resolution rate, and effectiveness.
5. Feeding historical outcome intelligence back into `IntelligenceSignal` to calculate `successProbability` and recommend historically proven actions.
6. Preparing a sanitized, structured data foundation (`LearningDatasetBuilder`) ready for future Q3 machine learning and predictive at-risk radars.

---

## 2. Business Objectives & Core KPIs
- **Close the Operational Loop:** Measure the real-world impact of interventions on tuition collection, student grades, attendance, and family retention.
- **Empower School Leadership:** Enable owners and principals to evaluate which departments and staff resolve risks fastest and most effectively.
- **Continuous Institutional Learning:** Recommend optimal intervention channels (e.g. *Phone call vs. In-person meeting*) based on historical success rates.
- **Zero UI Duplication:** Fully utilize canonical design system components (`RiskCenterCard`, `IntelligenceCard`, `ActivityTimeline`, `DataTableWidget`).

---

## 3. Detailed Specifications

### A. Outcome Tracking & Snapshots
- **Metrics Before:** Pre-intervention baseline (e.g. `engagementScore: 42`, `outstandingBalance: 15000`, `attendanceRate: 72%`, `gradeAvg: 54%`).
- **Action Taken:** Executed intervention (e.g. `Parent Alignment Meeting`, `Fee Restructuring Plan`, `Counselor Academic Session`).
- **Metrics After:** Post-intervention snapshot (e.g. `engagementScore: 68`, `outstandingBalance: 5000`, `attendanceRate: 88%`, `gradeAvg: 70%`).
- **Response & Completion Telemetry:** First response time (minutes), resolution duration (hours), deadline adherence.

### B. Outcome Classification
- `SUCCESS`: Risk fully mitigated; target metrics improved beyond required threshold.
- `PARTIAL_SUCCESS`: Meaningful improvement achieved, minor follow-up still warranted.
- `FAILED`: No positive movement in metrics despite task completion.
- `NO_IMPACT`: Situation remains stagnant without degradation or improvement.
- `ESCALATED`: Risk worsened or exceeded local scope, transferred to executive leadership.

### C. Intervention Effectiveness Score (0 - 100)
$$\text{Effectiveness Score} = \text{clamp}(0, 100, (\text{Risk Reduction \%} \times 0.50) + (\text{Response Speed Score} \times 0.25) + (\text{Resolution Quality Score} \times 0.25))$$

### D. Staff & Role Performance Intelligence
Aggregated per employee role (`Academic Counselor`, `Finance Officer`, `Principal`, `Registrar`, `Class Teacher`):
- Total Interventions & Completed Count
- Success Rate (%)
- Escalation Rate (%)
- Average First Response Time (Minutes)
- Average Resolution Time (Hours)
- Average Effectiveness Score (0–100)

### E. Continuous Intelligence Feedback Loop
Enriches `IntelligenceSignal` with:
- `historicalOutcome`: Summary of prior interventions for this entity or signal type.
- `successProbability`: Estimated likelihood of success (0.00 – 1.00) based on historical outcome distribution.
- `previousActions`: List of historically attempted interventions and their results.

### F. AI Preparation Layer (Q3 Machine Learning Dataset)
Builds clean, tabular/JSON training records:
`[schoolId, signalType, domain, actionType, assignedRole, initialSeverity, metricsBefore, responseDuration, resolutionDuration, metricsAfter, classification, effectivenessScore]`

---

## 4. API Endpoints
- `GET /intelligence/interventions/outcomes` &mdash; Query intervention outcome records with before/after metrics.
- `GET /intelligence/interventions/effectiveness` &mdash; Aggregate role performance, domain effectiveness, and AI dataset summary.
- `POST /intelligence/interventions/:id/outcome` &mdash; Record/evaluate an outcome for an intervention task.
- `GET /intelligence/interventions/learning-dataset` &mdash; Export AI training records.

---

## 5. Security, Multi-Tenancy & Privacy
- Strict `schoolId` multi-tenant scoping.
- Role-based data masking: Financial figures masked for non-finance roles.
- Zero PII leaks in dataset export.
