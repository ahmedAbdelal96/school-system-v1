# Phase B — Domain-Specific Management Intelligence

## Gap analysis matrix

**Final status:** `PARTIAL IMPLEMENTATION — POLICY GAPS REMAIN`

| Capability | Current evidence | Classification | Main gap / risk |
|---|---|---|---|
| Executive finance, academic, attendance, placement, family aggregates | `DashboardService`, `OperationalIntelligenceService`, Phase A audit | EXISTS — COMPLETE for current scope | Do not duplicate; definitions are not automatically reusable for new domains. |
| Complaint create/list/detail/history/response/note | Complaints controller/service and frontend workspace | EXISTS — COMPLETE for lifecycle scope | No management aggregation or SLA policy. |
| Complaint open count | Complaint status and indexed school fields | EXISTS — DATA ONLY | Queue population and period need product definition. |
| Complaint first response/resolution duration | History and public response timestamps | EXISTS — DATA ONLY | Qualifying event, clock, and period are undefined. |
| Complaint SLA breach | No SLA fields/configuration or evaluator | MISSING | Requires approved SLA policy; do not use 48/72/120-hour assumptions. |
| Staff/teacher roster | `Staff`, `Teachers`, teacher services | EXISTS — DATA ONLY | No approved capacity population/FTE semantics. |
| Teacher workload | Timetable statistics and teacher assignments | EXISTS — PARTIAL | Report context exists; executive meaning/threshold absent. |
| Timetable coverage/gaps | Academic operations reports | EXISTS — COMPLETE as report capability | Dashboard adapter and action semantics missing. |
| Pending staff requests | `Leaves` plus operational requests | EXISTS — PARTIAL | No approved management KPI period/threshold; no separate confirmed `staffRequests` table. |
| Leave/absence utilization | Leave dates/statuses | DATA AVAILABLE | Business denominator and policy missing. |
| Payroll/salary intelligence | `Salaries` contains amounts | UNSAFE / REJECT FOR GENERAL DASHBOARD | Confidential; no general management exposure. |
| Employee command workload | Employee workspace/performance API | EXISTS — UI/API | Personal task telemetry and heuristic scores are not institutional staffing truth. |
| Partner lifecycle and settlement operations | Partner management service/controller/UI | EXISTS — COMPLETE for domain operations | No management aggregate or approved aging definition. |
| Settlement payment/reversal ledger boundary | Partner service + ledger journal/reversal | EXISTS — COMPLETE for financial operation | Management intelligence must consume, never recreate, ledger truth. |
| Partner pending/approved settlement counts | Settlement statuses and school scope | EXISTS — DATA ONLY | Financial visibility and period/direction semantics need approval. |
| Partner settlement aging/payment delay | Settlement dates/statuses | MISSING AS POLICY | No due-date/aging anchor or threshold. |
| Security/compliance indicators | Security compliance reports | EXISTS — COMPLETE as separate report domain | Do not merge into business health without product ownership. |
| Composite campus health score | Current operational service implementation | EXISTS — IMPLEMENTATION ONLY | Not a product-approved, complete, or five-domain score. |
| Explainable domain health indicators | Partial existing cards/risk queue | PARTIAL | Complaints, staffing, partner, data quality, and source freshness are absent. |
| Cross-domain management read model | None beyond Phase A dashboard services | MISSING | Must reuse Phase A and domain reports; no duplicate source of truth. |
| Persona visibility matrix for Phase B | Existing domain permissions and finance masking | PARTIAL | Explicit per-metric role policy is required. |
| Arabic/English dashboard presentation | Existing localized dashboard components/messages | EXISTS — UI FOUNDATION | New contracts and empty/error states still need bilingual acceptance tests. |

## Product decision register

### Required before implementation

- Complaint SLA clock, qualifying response, resolution deadline, and category/severity rules.
- Staff capacity population, employment status, FTE/teacher denominator, period, and acceptable thresholds.
- Pending request population and approval aging semantics.
- Partner settlement aging anchor, due-date meaning, direction treatment, and amount visibility.
- Whether to retain, rename, or replace the current composite campus health score.
- Ownership, freshness, source-missing behavior, and persona visibility for each metric.

### Explicitly not approved

- 48/72/120-hour complaint thresholds.
- A five-pillar score with invented nominal/warning thresholds.
- Salary/payroll exposure in general management intelligence.
- Predictive or AI-generated staffing/partner/complaints metrics.

## Recommended implementation slices after decisions

1. Contract and policy slice: approve metric definitions, roles, periods, thresholds, and empty/error semantics.
2. Complaints read model: only the approved queue/response/resolution metrics, with timeline drill-down and tests.
3. Staff operations adapter: reuse academic operations/timetable/report semantics and pending request workflow.
4. Partner settlement adapter: reuse settlement and ledger truth, with finance masking and reconciliation tests.
5. Domain indicator presentation: separate cards/risk items, localized and permission-aware.
6. Composite score decision: implement only if policy is approved and versioned.
