# Product Discovery — Next Business Capability

**Status:** Discovery only. No production code, schema, migration, seed, API, or database change was made.

**Scope inspected:** `nestjs-school-api-v1`, `school-dashboard`, and the current documentation hub. The live repository code was treated as the technical source of truth; older audits were used as historical evidence only.

## 1. Executive Summary

The platform is no longer at the “missing basic ERP module” stage. It has active school, people, academic, attendance, finance, engagement, partner, transport, medical, reporting, and management-intelligence surfaces. The frontend baseline C.1–C.6 is closed within its documented scope.

The strongest remaining product gap is operational conversion: authoritative records can identify risk or pending work, but the path from “something requires attention” to “an accountable person completed a verified action” is fragmented. The current intervention and employee-work-queue code is useful as a read surface, but it synthesizes tasks into cache and includes heuristic or hard-coded work items. Domain workflows such as collections, parent requests, complaints, placement, and timetable gaps remain separate.

The serious candidates are therefore workflow capabilities that compose existing truths:

1. a durable cross-domain follow-up and accountability workflow;
2. a finance collections and payment-commitment workflow;
3. a stronger school onboarding/readiness workflow;
4. a family service case and communication follow-up workflow;
5. a student support/intervention plan workflow;
6. timetable coverage and substitute resolution, subject to missing staffing policy.

This report does not select the final business capability. The product owner should select it using frequency, measurable operational loss, data readiness, policy readiness, and implementation risk—not by the number of screens already present.

## 2. Current Capability Map

| Capability | Verified implementation | Maturity | Evidence and qualification |
|---|---|---|---|
| Authentication, tenant scope, roles, permissions, audit | Login/refresh/logout, `/auth/me`, role/persona/permission guards, school context, audit/security reports | Operational foundation | `nestjs-school-api-v1/src/modules/platform/auth`, `src/common/tenant`, `src/modules/platform/audit-logs`, and the C.4.1/C.4.2 audits. Backend guard behavior remains authoritative. |
| School and platform administration | School CRUD, logo/domain policy, users, roles, permissions, security monitoring, counters | Implemented surface | `src/modules/platform/schools`, `users`, `roles`, `permissions`, `security`, and corresponding admin routes. |
| School setup and readiness | Guided identity/calendar/structure/grading/modules/review flow, setup progress, readiness checks, current year/term and counts | Partial-to-operational | `src/modules/platform/school-setup/school-setup.service.ts`, `school-setup.controller.ts`, and `school-dashboard/src/app/[locale]/admin/school-setup/page.tsx`. The setup contract tracks readiness but does not make every structure or grading action one transactional onboarding operation. |
| Student admission, enrollment, guardians, and placement | Canonical admission service, profile-only/enrollment modes, guardian linking, academic enrollment, transactional class placement and movement history | Operational domain foundation | `src/modules/people/students/admission`, `placement`, `parents`, `prisma/schema.prisma` models `Students`, `StudentAcademicYears`, and guardian relations. |
| Student 360 | Profile, academic enrollment, attendance, grades/exams, finance, guardians, health, notes, placement, timeline, intelligence and family surfaces | Broad UI/API surface with weak spots | `school-dashboard/src/features/students/components/student-360` and `nestjs-school-api-v1/src/modules/people/students`. The legacy statistics paths still contain placeholder/TODO metrics, including pending documents, warnings, achievements, GPA/rank fallbacks, and several cross-module integrations. |
| Academic foundation | Academic years, terms, calendar, grades, classes, subjects, timetables, exams, grades, homework, materials, teacher notes and reports | Implemented broad surface | `src/modules/academics`, `src/modules/operations` reporting modules, and the academic lifecycle/placement audits. Multiple workflows still need coordinated policy when they cross domains. |
| Attendance and attendance reporting | Check-in/out, bulk marking, class/session records, device/NFC paths, student summaries, risk lists and reports | Implemented, historically fragmented | `src/modules/academics/attendance`, `attendance-reports`, `engagement/activity-attendance`, and `operations/transport`. The product has more than one attendance context, so future workflows must declare the context rather than merge records casually. |
| Finance and accounting | Fee structures, invoice generation, installments, payments, reversals, adjustments, waivers, day close, ledger, periods, currency, payment intents, finance reports and parent/student finance | Broad operational surface; high control risk | `src/modules/operations/fees-finance`, `finance-reports`, `ledger`, `wallet`, `wallet-funding`, and finance documentation. The accounting and ledger boundaries are strong enough to reuse, but any new collections workflow must not recreate financial state. |
| Communications and family engagement | Announcements, events, messaging, notifications/outbox, complaints, parent requests and student/parent portals | Implemented but fragmented | `src/modules/engagement`, `src/modules/operations/operational-requests`, and `school-dashboard/src/features/complaints`, `operational-requests`, and parent surfaces. There is no verified unified family service case spanning those workflows. |
| Complaints | Create, owner list/detail, management list/detail, status history, public responses, internal notes, attachments and tenant/visibility rules | Operational lifecycle; management intelligence policy incomplete | `src/modules/engagement/complaints`, `school-dashboard/src/features/complaints`, and `docs/business-flows/complaints-lifecycle.md`. SLA, due-date, response-time and complaint-report definitions remain product decisions. |
| Parent/staff operational requests | Parent absence/early-leave requests, staff requests, management list/detail, approve/reject/cancel, attachments, idempotency and notifications | Operational workflow | `src/modules/operations/operational-requests/operational-requests.controller.ts` and service; `school-dashboard/src/features/operational-requests`. The workflow is real, but it is not the same as a general follow-up/task system. |
| Partner management | Partner lifecycle, offers, redemptions, obligations, settlements, approvals, payments, reversals, history and partner UI | Operational and financial lifecycle | `src/modules/engagement/partner-management`, `school-dashboard/src/features/partner-management`, and partner implementation/concurrency audits. Settlement management reporting and aging policy are separate decisions. |
| Management Intelligence | Executive dashboard, operational intelligence, domain indicators, risk/action links, failure states and permission-aware masking | Implemented read model; action execution is weaker | `src/modules/platform/dashboard`, `employee-command`, related Phase A/B documents, and `school-dashboard/src/features/dashboard`. It is not a replacement for durable domain workflow state. |
| Employee Command / intervention execution | Employee workspace, synthesized interventions, assignment/completion/escalation APIs, outcome calculation and communication staging | Partial/weak operational truth | `src/modules/platform/employee-command` and `src/modules/platform/dashboard/services/intervention-engine.service.ts`. Completion and assignment mutate cache-backed synthesized task lists; some teacher duties and success probabilities are hard-coded or heuristic. |
| Reporting | Academic, attendance, exams, homework, engagement, transport, library, medical, finance, security/compliance and operational reports | Broad reporting surface | Report controllers/services under `src/modules/**` and matching `school-dashboard/src/features/*-reports`. Reports are useful sources, but they do not automatically provide a workflow owner or action state. |

## 3. Business Gap Map

The following gaps are supported by code or current product documents. They are not claims that the entire underlying domain is missing.

### 3.1 Attention is not consistently converted into accountable work

`InterventionEngineService` synthesizes tasks from overdue invoices, aging complaints, low grades, and unplaced students. `EmployeeWorkQueueService` consumes that queue and adds persona-specific duties. `completeTask`, `completeIntervention`, assignment, and escalation update cached task arrays rather than a durable intervention/task record. The teacher attendance and homework items in `employee-work-queue.service.ts` are generated with fixed identifiers and example-like descriptions.

Business effect: a manager can see a risk and a link, but the platform does not yet provide one durable, auditable follow-up record with an owner, due-date policy, evidence of action, and reliable lifecycle across cache expiry, users, and domains.

### 3.2 Finance can identify overdue work but not fully manage the human follow-up loop

Finance already has authoritative invoices, installments, payments, reversals, ledger postings, overdue snapshots, aging, reminder candidates, exceptions, timelines, and parent/student finance views. Relevant APIs include `FeesFinanceService.getReminderCandidates`, finance reports follow-up/aging endpoints, invoice timelines, and notification/outbox infrastructure.

What is not verified is a durable workflow for assigning a collector, recording contact attempts, capturing a payment promise, tracking a broken promise, escalating, and reconciling the next action without changing invoice or ledger truth. This is a workflow gap, not a missing finance table by default.

### 3.3 School setup has progress/readiness semantics but not a complete operational activation contract

The setup service records steps, checks identity/calendar/structure/grading/modules/schedule, exposes current year/term and counts, and blocks completion when required checks fail. The frontend provides a guided wizard and save-and-continue behavior.

The setup page saves identity, calendar, and module settings directly, while structure and grading steps use their own existing domain components/APIs. This is reasonable composition, but it means “setup complete” is a readiness assertion over several modules rather than a single transactional school activation flow. The product decision is whether that is sufficient or whether activation should include explicit templates, bulk provisioning, ownership, and post-setup validation.

### 3.4 Student 360 has a trust gap in older aggregate paths

The Student 360 UI has separate domain tabs and newer intelligence components, but `StudentStatisticsService` still documents TODO integration for attendance, grades, fees, wallets, notes, and activities. `StudentsService` still returns placeholder or default values for items such as pending documents, warnings, achievements, GPA/rank in some paths, and admissions/fee summaries.

Business effect: a school may see a polished student profile while some aggregate statistics are not authoritative. Any next capability using Student 360 must select the canonical endpoint per metric and avoid the legacy placeholder aggregate.

### 3.5 Family service work is distributed across separate workflows

Complaints, absence/early-leave requests, staff/management requests, messaging, announcements, notifications, and parent finance all exist. Each has its own permissions and lifecycle. There is no verified common service case that relates a parent issue, linked student, communication history, request outcome, and follow-up owner while preserving internal-note and financial privacy rules.

This is a real fragmentation finding, but a unified case-management product would be a substantial new domain. It should not be built merely to make navigation look more unified.

### 3.6 Scheduling reports can expose gaps without proving the resolution workflow

Academic operations reports expose timetable coverage, teacher-subject coverage, completeness, gaps, and conflicts. The repository also has teachers, assignments, timetables, attendance and operational requests. A complete substitute/coverage command is not established by those reports alone; staffing status, availability, employment scope, and approval rules are not sufficiently defined.

## 4. Candidate Product Capabilities

### Candidate A — Durable Daily Follow-Up & Accountability Workflow

**Problem:** Managers and staff need a durable, owned next action for overdue finance, complaints, academic distress, unplaced students, attendance risks, and approved requests. The current read model and intervention queue can identify work, but task lifecycle is cache-backed and heterogeneous.

**Users:** Principal/general manager, registrar, finance manager, academic manager, counselor, operations manager, and assigned staff.

**Current workflow:** Dashboard/risk item → domain drill-down → manual assignment or separate domain action → optional intervention completion/outcome cache update.

**Future workflow:** Authoritative source record → explainable candidate action → accepted/assigned follow-up → due date governed by approved policy → domain action → evidence/comment → completed/escalated outcome → audit and notification. The source domain remains authoritative; the follow-up record only records work around it.

**Existing data/source of truth:** Complaints, FeeInvoices/Payments/Ledger, Grades, Attendance, StudentAcademicYears, operational requests, partner settlements, interventions, audit logs, and outbox events. Existing read-model services and domain APIs are reusable.

**Missing pieces:** Durable follow-up ownership and status, source reference integrity, due-date policy, assignment rules, idempotent commands, audit semantics, notification approval, and cross-domain permission rules.

**Value:** High. It reduces manual spreadsheets and memory-based follow-up, improves accountability, and makes the existing intelligence actionable.

**Complexity/dependencies:** High complexity and high dependency risk because it crosses many domains. Data readiness is medium: source records are strong, but task policy and persistence are not.

**Risks:** Becoming a duplicate status system, leaking finance/private data, generating false tasks from heuristics, or implying SLA rules that have not been approved.

### Candidate B — Receivables Collection & Payment-Commitment Workflow

**Problem:** Finance teams can see aging and reminder candidates, but the human process of contact, promise, next action, escalation, and outcome is not a first-class workflow.

**Users:** Finance manager, accountant/collector, school manager, and parent through approved communication channels.

**Current workflow:** Finance reports/overdue list → invoice/ledger detail → manual contact or payment → separate notification/payment surfaces.

**Future workflow:** Filtered collection worklist → assign owner → contact through approved channel → record attempt and promise without editing accounting truth → monitor promise date → record payment, broken promise, waiver, or escalation → reconcile to invoice/ledger.

**Existing data/source of truth:** `FeeInvoices`, `FeeInstallments`, `FeePayments`, `LedgerJournal`, `LedgerPosting`, parent/student finance APIs, `getReminderCandidates`, finance reports, and notification outbox.

**Missing pieces:** Collection case/contact-attempt model, promise-to-pay policy, consent/channel rules, collector assignment, escalation policy, and reporting definitions. These should be additive only if product approval confirms the workflow.

**Value:** High and frequent. It can reduce overdue follow-up effort and improve cash collection accountability without changing ledger truth.

**Complexity/dependencies:** Medium-high complexity, high financial dependency risk, high data readiness. It must preserve idempotency, currency ownership, day-close, authorization, and ledger boundaries.

**Risks:** Treating a promise as a payment, contacting the wrong guardian, exposing balances to unauthorized users, or creating duplicate reminders and ledger side effects.

### Candidate C — School Activation & Readiness Completion

**Problem:** New schools need a reliable path from identity and settings to an operational academic calendar, structure, grading, enabled modules, and readiness confirmation.

**Users:** School administrator, onboarding/support staff, and company-level implementation staff where explicitly authorized.

**Current workflow:** Guided setup wizard plus separate academic structure, grading, and module screens; completion checks aggregate existing records.

**Future workflow:** Choose a school template → confirm identity/localization → create or select academic calendar → bulk-create structure and grading defaults → enable modules with dependency warnings → review missing operational prerequisites → complete activation without silently enabling incomplete domains.

**Existing data/source of truth:** `Schools`, `SchoolSettings`, `SchoolModule`, `AcademicYears`, `AcademicTerms`, `GradeLevels`, `Classes`, `GradingScales`, and existing setup/readiness APIs.

**Missing pieces:** Product templates, explicit provisioning ownership, dependency rules, bulk actions, rollback/retry semantics, and a decision on which modules are required for activation.

**Value:** Medium-high, especially for onboarding and implementation time; low frequency after a school is active.

**Complexity/dependencies:** Medium complexity and medium dependency risk. Data readiness is medium-high because records exist, but product templates and requiredness rules are not fully defined.

**Risks:** Accidentally activating incomplete academic configuration, creating duplicate structures on retries, or turning optional settings into mandatory policy.

### Candidate D — Family Service Case & Communication Follow-Up

**Problem:** A parent concern may span a complaint, absence request, early leave, finance question, notification, and linked student, but the current product treats these as separate modules.

**Users:** Parent, family-service/front-office staff, principal, registrar, and authorized management users.

**Current workflow:** Parent submits a specific complaint/request or uses messaging; staff reviews each module separately; notifications and responses are recorded in their own areas.

**Future workflow:** Parent/service staff opens a typed case → links permitted student/context → routes to the responsible domain → records public communication and internal work separately → resolves with an auditable outcome while keeping finance, health, and internal notes restricted.

**Existing data/source of truth:** Complaints and history, operational requests and attachments, parent-student links, messaging, notifications/outbox, student profile, and finance/attendance APIs for authorized drill-down only.

**Missing pieces:** Case taxonomy, cross-domain linking policy, ownership/priority rules, communication timeline, privacy boundaries, and resolution semantics.

**Value:** Medium-high; it reduces fragmented front-office handling and improves parent communication/accountability.

**Complexity/dependencies:** High complexity and high dependency risk. Data readiness is medium because underlying records exist but were not designed as one case.

**Risks:** Duplicating complaints/requests, exposing internal notes or financial/medical details, and creating a broad CRM before the school’s service model is defined.

### Candidate E — Student Support Plan & Intervention Workflow

**Problem:** Academic risk, attendance patterns, placement, behavior/notes, family contact, and finance context can be visible separately, but a counselor or academic manager lacks a clearly defined support-plan lifecycle.

**Users:** Academic manager, counselor, teacher, registrar, principal, and authorized parent/student participants.

**Current workflow:** Student 360 and dashboard indicators → separate attendance/grade/notes/parent workflows → optional intervention task.

**Future workflow:** Confirm a support concern from an authoritative record → create a bounded support plan → assign actions and review dates → record permitted interventions and family communication → review measurable academic/attendance outcomes → close or escalate.

**Existing data/source of truth:** Grades/exams, attendance, StudentAcademicYears, teacher notes, parent links/requests, activities, student intelligence, intervention engine and outcome services.

**Missing pieces:** Support-plan model and states, consent/privacy policy, authoritative metric definitions, review cadence, intervention ownership, and a non-heuristic outcome contract.

**Value:** High for student outcomes but depends on school counseling practice and consistent data.

**Complexity/dependencies:** High complexity, high dependency risk, medium data readiness. It should not consume placeholder StudentStatistics values.

**Risks:** Labeling students unfairly, exposing sensitive information, treating low grades as a diagnosis, or creating a second academic/attendance truth.

### Candidate F — Timetable Coverage & Substitute Resolution

**Problem:** Reports can show schedule gaps or conflicts, but the operational path to find an eligible available teacher, approve a change, notify affected people, and preserve timetable history is not established.

**Users:** Academic manager, operations manager, principal, teachers, and possibly HR.

**Current workflow:** Timetable/coverage reports → manual coordination outside the system → timetable or request updates.

**Future workflow:** Detect a gap/conflict → propose eligible coverage using approved availability rules → approve → publish/notify → record attendance and timetable context.

**Existing data/source of truth:** `Timetables`, teacher/subject assignments, classes, academic year/term, attendance, operational requests, and academic operations reports.

**Missing pieces:** Availability/shift model, substitute eligibility, approval policy, notification contract, effective-date/history rules, and conflict resolution semantics.

**Value:** Potentially high and frequent, but evidence of the precise school pain and policy is not yet strong enough.

**Complexity/dependencies:** High complexity, high dependency risk, low-medium data readiness. This candidate should not be started from reports alone.

**Risks:** Assigning an ineligible teacher, corrupting timetable/history, or changing attendance meaning through an unapproved substitution model.

## 5. Candidate Comparison

| Candidate | Business value | Frequency | Complexity | Data readiness | Dependency risk | Evidence strength | Product posture |
|---|---|---:|---:|---:|---:|---|---|
| A. Durable follow-up/accountability | High | High | High | Medium | High | Strong code evidence from cache-backed interventions and queues | Strong cross-domain candidate; requires scope control |
| B. Receivables collection workflow | High | High | Medium-high | High | High | Strong finance APIs and clear operational gap | Strong domain candidate if revenue collection is priority |
| C. School activation/readiness | Medium-high | Low after onboarding | Medium | Medium-high | Medium | Strong existing setup surface; product template gap | Good onboarding candidate, not a daily operations solution |
| D. Family service case | Medium-high | Medium-high | High | Medium | High | Strong fragmented-domain evidence | Valuable but risks creating a broad second CRM |
| E. Student support plan | High | Medium-high | High | Medium | High | Strong domain data, incomplete support semantics | High impact; requires safeguarding and policy decisions |
| F. Timetable coverage/substitution | Potentially high | High | High | Low-medium | High | Reports exist, policy evidence weak | Discovery only until staffing rules are approved |

The table intentionally does not force a winner. A high-value candidate with low policy readiness can be a worse next phase than a narrower candidate with clear ownership and measurable outcomes.

## 6. Recommended Decision Framework

The product owner should choose the next capability using these questions:

1. Which role loses the most time or revenue today, and how was that loss observed?
2. Is the problem daily/weekly enough to justify a new operational workflow?
3. Can the first release use an existing authoritative source without creating duplicate business state?
4. What exact action changes after the capability is delivered?
5. Who owns the queue, what is the expected response, and what counts as completion?
6. Which data is sensitive, and which role/persona can see it?
7. Are the required policy decisions already approved, especially for finance, complaints, staffing, and student support?
8. What measurable outcome will be reviewed after 30–90 days: collection recovery, time-to-resolution, setup time, pending-request age, placement completion, or coverage resolution?
9. Can the capability launch in one school with bounded permissions and reversible configuration?
10. What is explicitly out of scope so it does not become a duplicate dashboard, CRM, HR system, or ledger?

## 7. Reuse Opportunities

The strongest reuse path is composition, not another parallel domain model:

- Reuse `OperationalIntelligenceService` and the existing dashboard read models for explainable source links; do not move domain calculations into a new workflow module.
- Reuse `InterventionEngineService`, `InterventionOutcomeService`, `EmployeeWorkQueueService`, and `OutboxService` only after deciding which parts must become durable and authoritative.
- Reuse `FeesFinanceService`, `FinanceReportsService`, invoice timelines, reminder candidates, payment intents, and ledger services for any collections capability.
- Reuse `OperationalRequestsService` and its parent/staff/management permission boundaries rather than creating a second approval system.
- Reuse complaints history/public response/internal-note visibility rules for any family service workflow.
- Reuse `StudentAcademicYears` and placement services for academic context; never infer historical class/year from summary fields.
- Reuse `SchoolSetupService`, `SchoolSettings`, academic lifecycle services, grading scales, and existing structure APIs for onboarding.
- Reuse parent-student links, notification templates, outbox events, and messaging only with explicit consent and audience rules.
- Reuse `@Auth`, `CurrentSchool`, tenant context, audit logs, idempotency, and existing localized dashboard primitives.
- Reuse current report endpoints and definitions as drill-down sources, but do not treat reports as permission to mutate domain records.

## 8. “Do Not Build” List

- **Another executive dashboard:** Management Intelligence and Executive Dashboard already exist. The next problem is action ownership, not another card grid.
- **An opaque composite health score:** Current health-like calculations are implementation behavior, not approved policy. Do not add a new score without ownership, period, thresholds, missing-data semantics, and permission rules.
- **A second finance or ledger state:** Collection follow-up must wrap invoices/payments/ledger; it must not represent “paid”, “waived”, “reversed”, or “settled” independently.
- **A generic CRM before the family-service problem is scoped:** Complaints, requests, messaging, notifications, and parent links already exist; unify only a demonstrated case workflow.
- **Predictive AI recommendations:** The repository has data and heuristic intelligence, but no validated decision policy or outcome data sufficient to justify predictive operations.
- **Salary or private evaluation intelligence in general management views:** Existing documentation and permission boundaries treat these as confidential.
- **A second Student 360 aggregate endpoint:** Legacy statistics include placeholders; first select and reconcile authoritative metrics.
- **Arbitrary SLA thresholds:** Do not introduce complaint, staff, partner, or finance deadlines without product ownership and policy.
- **Mobile parity solely because a route is absent:** No mobile client requirement is established in this study; validate the user/device problem first.
- **A replacement school-setup system:** Extend the current setup contract only if onboarding evidence proves it is the chosen business problem.

## 9. Product Decisions Required

Before implementation, the product owner must decide:

### Portfolio choice

- Which candidate is the next priority and which measurable outcome defines success?
- Which persona owns the capability and which school(s) will pilot it?
- Is the first release a workflow, a report enhancement, a communication loop, or a controlled combination?

### Cross-domain follow-up

- Are follow-up records durable business objects or only short-lived tasks?
- Which source types may create tasks, and how are duplicates suppressed?
- Who can assign, reassign, complete, comment, escalate, and reopen?
- What is the due-date policy and what is the audit/event requirement?

### Finance collections

- What counts as a contact attempt, promise, broken promise, escalation, and resolution?
- Which parent/guardian may be contacted and through which channels?
- How are currency, invoice status, day close, ledger posting, waivers, and payment intents preserved?
- What financial information may each role see?

### School activation

- Which setup steps are required for operational activation?
- Are templates needed for calendar, structure, grading, and modules?
- What retries are idempotent, and what can be safely rolled back?
- Does completing setup enable modules or only record readiness?

### Family service and student support

- Which cases are truly shared across complaints, requests, messaging, and finance?
- What data is public, internal, sensitive, or parent-visible?
- What support-plan and safeguarding policies exist for students?
- Which metrics are authoritative and how are false positives handled?

### Scheduling coverage

- What is the teacher availability and substitute eligibility model?
- Who approves a coverage change and how does it affect timetable/attendance history?

## 10. Proposed Next Phase Structure

**Recommended exact next phase name:** **Next Product Discovery — Operational Follow-Up & Accountability Decision**

This is a discovery/decision phase, not an implementation phase. It should:

1. Validate the highest-cost workflow with school operators using observed examples, not assumed pain.
2. Compare Candidate A against Candidate B using a small set of real operational cases.
3. Select one bounded first workflow and explicitly reject the others for the current cycle.
4. Map each command and read to its existing source of truth, permission, tenant scope, audit event, and idempotency rule.
5. Define lifecycle states, owner/assignment rules, due-date policy, notifications, empty/error behavior, and measurable outcomes.
6. Produce an approved PRD, service blueprint, API contract outline, and ADR before any schema or UI implementation.
7. Define a pilot, rollback/disable strategy, and post-launch measurement plan.

No production implementation should begin until the product owner approves the selected capability and the required business policies.

## Discovery Conclusion

### Current product maturity summary

The platform has broad implemented domain coverage and a closed frontend technical baseline. Finance, academic, student, parent, complaint, request, partner, and reporting surfaces are materially present. Several cross-domain intelligence and workflow pieces are newer and less authoritative than their UI suggests.

### Major verified business gaps

- No consistently durable, accountable follow-up lifecycle across existing operational risks.
- Finance aging and reminder data lacks a complete human collection/commitment loop.
- School setup readiness is composed across modules but lacks a fully defined activation policy/template contract.
- Legacy Student 360 aggregates still contain placeholder or TODO paths that must not be treated as authoritative.
- Family service work is fragmented across complaints, requests, messaging, notifications, and finance.
- Timetable coverage resolution lacks enough staffing policy to justify implementation.

### Candidate capabilities

Durable daily follow-up/accountability, receivables collection workflow, school activation/readiness, family service case management, student support plans, and timetable coverage/substitute resolution.

### Reuse opportunities

Existing domain services, source models, reports, outbox/notifications, tenant/permission guards, audit logs, and frontend workspace primitives can support the next capability without creating duplicate domain truth.

### Product decisions required

The owner must choose the target problem, accountable persona, pilot scope, lifecycle/policy rules, privacy boundary, success metric, and explicit non-goals before implementation.

### Exact recommended next discovery/implementation phase name

**Next Product Discovery — Operational Follow-Up & Accountability Decision**

### Change confirmation

NO production code, Prisma schema, migration, seed data, API, frontend behavior, or database was changed in this discovery phase.
