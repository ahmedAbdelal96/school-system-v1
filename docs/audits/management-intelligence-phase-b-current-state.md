# Phase B — Domain-Specific Management Intelligence

## Current-State Audit

**Status:** `DISCOVERY BASELINE — IMPLEMENTATION SLICE AUTHORIZED`  
**Scope:** repository-grounded discovery plus the bounded implementation described in the [implementation contract](../product/management-intelligence-phase-b-implementation-contract.md).

## Executive summary

Phase A provides a usable executive read-model foundation in `DashboardService` and `OperationalIntelligenceService`. It already aggregates finance, academic performance, today’s attendance, placement backlog, and family/sibling signals. The executive dashboard consumes `/dashboard/executive` and `/dashboard/intelligence` and applies existing role masking.

The implementation now adds a domain-specific read model for complaints, staff operations, and partner settlement workflow. It uses bounded aggregates and retains the current dashboard composite only for Phase A compatibility; the composite and hard-coded thresholds are not promoted to Phase B policy.

## Source-of-truth findings

### Complaints SLA intelligence — PARTIAL foundation, no SLA policy

Confirmed backend sources:

- `Complaints`: `schoolId`, creator, optional related student, category, subject, description, status, `createdAt`, `updatedAt`.
- `ComplaintHistory`: status/action history, reason, actor, timestamp.
- `ComplaintPublicResponses`, `ComplaintInternalNotes`, and `ComplaintAttachments`.
- `ComplaintCategories`: school-owned or global active categories.
- Status enum currently contains only `SUBMITTED`, `UNDER_REVIEW`, `RESOLVED`, and `REJECTED`.

Confirmed current behavior:

- Management and owner lists are available through `ComplaintsController` and are school-scoped.
- My-complaints reads are restricted by `createdByUserId` and hide internal notes.
- Management detail includes internal notes; public response and status actions are permission-gated.
- Creation records an initial history row and publishes an outbox event.
- History timestamps can support age, first response, and resolution-duration calculations, but no service currently exposes those as management metrics.

Not confirmed / missing:

- No `slaHours`, working-hours calendar, due date, first-response deadline, or resolution deadline exists.
- No approved definition of “first response”; a status transition and a public response are different events.
- No category/severity-specific SLA policy exists.
- No complaint aggregation endpoint or dashboard widget exists.
- No complaint report, export, or dashboard risk signal was found.

Therefore open count and age are data-derivable, while overdue, response-time, resolution-time, and SLA-breach metrics are **NEEDS PRODUCT DECISION**.

### HR / staff capacity — PARTIAL operational data, incomplete HR intelligence

Confirmed models and sources:

- `Staff`: user, school, optional position, lifecycle/deletion fields.
- `Teachers`: user, school, lifecycle/deletion fields.
- `TeacherSubjects` and `Timetables`: teaching assignments, timetable slots, substitutions, and workload-related data.
- `Leaves`: staff/teacher request record with request type, date range, status, reviewer, and idempotency key. General staff requests are represented by `requestType`, not a separate confirmed `staffRequests` table.
- `Salaries`: school/user/amount/payment date; confidential.
- `TeacherEvaluations`: teacher, submitter, date, rating, comments; access must remain restricted.

Confirmed capabilities:

- Teacher/staff CRUD and teacher assignment flows exist.
- Timetable statistics expose teacher workload and other timetable summaries.
- Academic operations reports expose timetable coverage, teacher-subject coverage, class/subject completeness, gaps, and conflict details.
- Operational Requests exposes staff request queues, approval/rejection, and date validation.
- Employee Command exposes a personal work queue and workload telemetry. Its workload score includes heuristic/simulated values and is not an institutional staffing KPI.
- The executive dashboard currently shows teacher count and a student/teacher ratio; it does not expose a staff-capacity read model.

Missing or unsafe to infer:

- No authoritative employment status, FTE, department, position taxonomy, shift roster, payroll period, or approved capacity target was found.
- A student/teacher ratio is not equivalent to staffing capacity or timetable coverage.
- Leave utilization, absence rate, late rate, overtime, staffing gaps, and department capacity require explicit population and period definitions.
- Salary and evaluation data must not be pulled into executive management telemetry.

### Partner settlement intelligence — DOMAIN EXISTS, management read model missing

Confirmed partner source of truth:

- `Partners`, `PartnerOffers`, `OfferRedemptions`, `PartnerFinancialObligations`, `PartnerSettlements`, `PartnerSettlementLines`, and `PartnerHistory`.
- Obligation direction is `SCHOOL_TO_PARTNER`, `PARTNER_TO_SCHOOL`, or `NONE` at the offer/settlement boundary.
- Obligation statuses are `OPEN`, `SETTLED`, `ADJUSTED`, `REVERSED`, and `CANCELLED`.
- Settlement statuses are `OPEN`, `CALCULATED`, `PENDING_APPROVAL`, `APPROVED`, `PAID`, `REJECTED`, `DISPUTED`, `CANCELLED`, and `REVERSED`.
- Settlement amount, currency, period, approval/payment actors and dates are stored. Payment posts through the ledger and reversal requires the original payment journal.

Confirmed APIs:

- Partner, offer, redemption, history, document, and settlement endpoints exist in `PartnerManagementController`.
- Every endpoint uses `@CurrentSchool()` and explicit partner permissions.
- Settlement calculation uses open obligations and writes settlement lines transactionally.
- Payment and reversal use row locking, idempotent ledger source keys, school scope, and status checks.

Missing for management intelligence:

- No partner settlement aggregation/report endpoint was found.
- No approved aging or payment-delay definition exists.
- No management dashboard card or risk signal consumes settlement data.
- Any amount shown outside finance-authorized roles needs an explicit masking policy; ledger remains the accounting truth.

### Health indicators — existing implementation is an operational score, not an approved health model

`OperationalIntelligenceService` currently synthesizes risks from finance delinquency, academic risk, today’s attendance, and unplaced students, plus a family/sibling opportunity. It computes a clamped `campusHealthScore` from counts of generated critical and warning risks. The daily brief has finance, academic, attendance, and family tiles.

This is an implemented behavior, not evidence of a product-approved “school health score”. It currently excludes complaints, staff capacity, partner settlements, security/compliance, data quality, and failed operations. Its fallback values and thresholds are implementation defaults and must not be promoted into Phase B policy without product approval.

## Existing reports and analytics inventory

| Capability | Evidence | Classification | Phase B reuse decision |
|---|---|---|---|
| Executive dashboard | `GET /dashboard/executive`, `DashboardService` | EXISTS — COMPLETE for current scope | Reuse contract; do not duplicate finance/academic queries without a bounded extension. |
| Operational intelligence | `GET /dashboard/intelligence`, `OperationalIntelligenceService` | EXISTS — COMPLETE for current implemented domains | Reuse service boundary; domain additions require approved definitions. |
| Finance reports | Finance reports controller/service: overview, trends, breakdown, overdue, aging, follow-up, lifecycle, impact, operations | EXISTS — COMPLETE for finance reporting scope | Finance remains authoritative; management metrics may consume approved aggregates. |
| Attendance reports | Overview, trends, breakdown, class/student summaries, risk lists, daily movement, class-session reports | EXISTS — COMPLETE for reporting scope | Reuse selected report semantics; preserve today’s attendance boundary. |
| Academic operations reports | Coverage, teacher-subject coverage, completeness, gaps, conflicts, breakdowns | EXISTS — COMPLETE for academic operations scope | Candidate source for timetable coverage; no new staffing truth. |
| Exams/grades reports | Overview and student/performance summaries | EXISTS — COMPLETE for academic reporting scope | Reuse only existing score definitions. |
| Security/compliance reports | Overview, trend, breakdown, action queue, actor/IP investigation | EXISTS — COMPLETE for security reporting scope | Keep separate from a business-health score until policy is defined. |
| Complaints reports | Complaint CRUD/management workspace only | EXISTS — UI + domain data; report MISSING | Add only after SLA semantics are decided. |
| Partner reports | Partner workspace and settlement endpoints | EXISTS — UI + transaction APIs; aggregation MISSING | Add a read model only after aging/exposure definitions are approved. |
| HR reports | Teacher/timetable statistics and operational requests | PARTIAL; dedicated HR intelligence MISSING | Do not infer HR KPIs from unrelated tables. |

## Frontend current state

The executive dashboard is composed from `DashboardPage`, `ExecutiveHeader`, `DailyExecutiveBriefCard`, `StatsOverview`, `FinancialIntelligenceCard`, `AcademicIntelligenceCard`, `OperationalTelemetryCard`, `ExecutiveRiskCenter`, and calendar widgets. It has loading/empty states in the current components, localized dashboard messages, and existing action URLs.

Complaint screens exist for creation, owner/my list and detail, management list/detail, timeline, public responses, and internal notes. Partner screens exist for partners, offers, redemptions, settlements, and details. Staff request screens exist for staff and management requests. None of these surfaces is a Phase B domain-intelligence drill-down from the executive dashboard.

## Security findings

- Domain controllers generally derive scope from authenticated context (`@CurrentSchool()` / `schoolId`) and permission decorators.
- Complaints enforce owner versus management visibility, including internal-note separation and parent/student relationship checks.
- Partner endpoints enforce school scope and settlement-specific permissions; payment is ledger-bound.
- Dashboard role masking filters finance risks/opportunities for teacher-only roles, but the Phase B visibility matrix still needs an explicit policy for principal, academic, finance, HR, and partner personas.
- Salary amounts, evaluations, complaint text, internal notes, and student-linked details must not be exposed by aggregate endpoints without explicit authorization.

## Performance findings

Phase A removed the documented artificial attendance row limit and moved its existing executive aggregates database-side. The current services still contain raw queries and independent domain reads. Opportunities for a later implementation include reusing existing aggregates, avoiding duplicate scans, indexing complaint status/date and settlement status/period access patterns, and bounding drill-down pagination.

These are opportunities only. No performance change was made or benchmarked in Phase B. Existing cache TTLs must be treated as implementation details until refresh expectations are agreed.

## Confirmed boundaries

1. Domain sources remain the source of truth.
2. Management intelligence is read-only and explainable.
3. Ledger postings remain the accounting truth for partner settlement payment.
4. Tenant and permission checks remain domain-owned; dashboard aggregation cannot bypass them.
5. Product thresholds, SLA clocks, health scoring, and visibility are not approved by this audit.
