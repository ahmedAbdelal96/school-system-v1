# Phase B — Domain-Specific Management Intelligence

## Product Blueprint

**Status:** `IMPLEMENTATION BOUNDARY APPROVED`  
This document is a blueprint; the exact delivered metrics and deferred policy items are recorded in the [implementation contract](management-intelligence-phase-b-implementation-contract.md).

## Product intent

Management intelligence should answer “what requires attention now?” with a traceable source record, a clear period, permission-aware visibility, and a direct action. It must not become a second source of truth or a collection of unapproved charts.

## Proposed metric inventory

The table deliberately records undefined fields instead of inventing thresholds.

| Metric / business question | Source of truth | Population and period | Formula | Threshold | Visibility | Action / empty and error behavior | Status |
|---|---|---|---|---|---|---|---|
| Open complaints requiring review | `Complaints` status and school scope | `SUBMITTED`/`UNDER_REVIEW`; period must be decided (current queue vs date range) | Count by school and status | **NEEDS PRODUCT DECISION** | Complaint-management permission; aggregate visibility needs decision | Link to management queue with school scope; empty = “no open queue”; error = retry and no stale claim | DATA DERIVABLE; policy pending |
| Complaint first-response time | `ComplaintPublicResponses` and/or `ComplaintHistory` | Per complaint; calendar vs business time undefined | First qualifying response/history timestamp minus creation | **NEEDS PRODUCT DECISION** | Complaint-management permission | Drill down to timeline; no metric until “qualifying response” is decided | DECISION REQUIRED |
| Complaint resolution time / overdue | `Complaints` + `ComplaintHistory` | Resolved complaints or open queue; period undefined | Resolution timestamp minus creation; deadline rule undefined | **NEEDS PRODUCT DECISION** | Complaint-management permission | Drill down to complaint detail; never label SLA breach before policy exists | DECISION REQUIRED |
| Staff currently available for operations | `Staff`, `Teachers`, `Leaves`, timetable/assignment data | Active roster and selected date/term; employment semantics missing | Cannot be finalized from current fields | **NEEDS PRODUCT DECISION** | Management/HR permissions; no salary data | Link to staffing/timetable workspace; empty = source not configured | BLOCKED BY SOURCE DEFINITION |
| Timetable coverage requiring attention | Academic operations reports and `Timetables` | Selected school, academic year, term, and active timetable scope | Use the existing report’s coverage definition | Existing report semantics; management warning threshold undecided | Academic/operations permissions | Link to academic operations gaps; empty = no schedule configured; report errors remain explicit | EXISTS AS REPORT; dashboard integration pending |
| Pending staff requests | `Leaves` with request type/status | Current school and request queue; date window undefined | Count pending records by request type | **NEEDS PRODUCT DECISION** | Management/HR permissions | Link to management requests; empty = no pending approvals | DATA DERIVABLE; policy pending |
| Approved partner settlements awaiting payment | `PartnerSettlements` status and direction | School scope; current unpaid approved settlements | Count and/or sum by direction; financial display policy required | **NEEDS PRODUCT DECISION** | Finance/partner settlement permissions | Link to settlement workspace; amount masked or withheld where policy requires | DATA DERIVABLE; finance policy pending |
| Partner settlement aging/payment delay | Settlement period, approval/paid dates, ledger truth | Approved/unpaid settlements; aging clock and due date undefined | Paid date minus approval date or period end; choice undefined | **NEEDS PRODUCT DECISION** | Finance/partner settlement permissions | Link to settlement detail; no “late” label without policy | DECISION REQUIRED |
| Explainable operational indicators | Existing finance, academic, attendance, placement, request, complaint, partner, and security sources | Each domain must retain its own period and semantics | No single combined formula approved | **NEEDS PRODUCT DECISION** | Persona-specific; domain permission remains authoritative | Show individual indicators and explanations before any composite score | RECOMMENDED: separate indicators |
| Composite school health score | No independent source; current dashboard has an implementation score | Period, ownership, thresholds, and missing-data semantics undefined | Current implementation subtracts weights from generated risk counts; not approved policy | **NEEDS PRODUCT DECISION** | **NEEDS PRODUCT DECISION** | Prefer domain cards and risk queue until defined; partial/error state must be visible | DEFER |

## Product decision register

### DECIDED / confirmed by existing architecture

- Domain data and the finance ledger remain authoritative.
- Tenant isolation and domain permissions cannot be bypassed by a dashboard endpoint.
- Salary and confidential evaluation details are excluded from general management intelligence.
- Phase A read-model and aggregation boundaries should be reused.

### RECOMMENDED, not approved

- Add domain-specific indicators before attempting a composite score.
- Make every metric drill down to a filtered source workspace.
- Use explicit “not configured”, “no data”, “partial data”, and “failed to load” states.
- Keep finance amounts separated from operational counts and apply the existing finance masking policy.

### NEEDS PRODUCT DECISION

1. Complaint SLA clock: calendar hours or school business hours.
2. Qualifying first response: public response only, management status transition, or both.
3. Complaint resolution deadline and category/severity overrides.
4. Staff roster definition: teachers only, all staff, or both; active status and FTE semantics.
5. Staff capacity definition and acceptable student/teacher or timetable coverage thresholds.
6. Pending-request population and period.
7. Partner settlement aging anchor: settlement period end, approval date, or an explicit due date.
8. Partner financial visibility by role/persona and direction.
9. Health indicator ownership, refresh expectation, missing-data behavior, and whether a composite score is wanted at all.
10. Date-range and academic-year filters for management intelligence.

### DEFERRED

- Predictive complaints, staffing, or partner forecasting.
- Automated substitute recommendations.
- A single opaque “school health” ranking.
- Cross-school benchmarking unless an explicit company-level product and authorization model is approved.

## Acceptance criteria for a later implementation

- Every metric has a source record, school scope, period, formula, threshold owner, and permission rule.
- No metric reimplements finance, HR, complaints, or partner state transitions.
- Every alert has a drill-down action and an explainable empty/error state.
- Backend response contracts support Arabic/English presentation without embedding locale-specific business logic.
- Tests cover school isolation, role visibility, empty data, partial data, stale cache behavior, and authoritative record reconciliation.
