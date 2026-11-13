# Reporting Architecture Blueprint

## Purpose

This document is the source of truth for reporting architecture across the School & Nursery Management System before report implementation begins.

It is intentionally:

- product-specific to this codebase
- implementation-oriented
- backend-first in architecture
- practical for real school and nursery operations

It is not a UI spec, endpoint implementation, or report-by-report coding task. It defines the reporting model we will build against.

---

## 1. Report Domain Map

### 1.1 Platform and governance domains

- `schools`
- `users`
- `roles`
- `permissions`
- `auth`
- `security`
- `audit-logs`
- `rate-limits`

These domains power operational and compliance reporting, multi-school oversight, and platform health.

### 1.2 Academic structure domains

- `academic-years`
- `academic-terms`
- `academic-calendar`
- `grade-levels`
- `classes`
- `subjects`
- `class-subjects`
- `teacher-subjects`
- `timetables`
- `grading-scales`

These domains are the structural dimensions used by many reports. They should be treated as reporting dimensions, not just CRUD entities.

### 1.3 People and lifecycle domains

- `students`
- `teachers`
- `parents`
- `teacher-notes`

These domains provide identity, ownership, guardianship, classroom assignment, and student risk context.

### 1.4 Academic operations domains

- `attendance` as the single owner of academic attendance
- `exams`
- `grades`
- `homework`
- `subject-materials`

These are the first reporting priorities because they directly drive school operations, parent visibility, teacher workflow, and student progress.

### 1.5 School life and engagement domains

- `activities`
- `activity-attendance`
- `announcements-events`
- `notifications`
- `messaging`

`activity-attendance` remains a separate reporting domain and must not be merged into academic attendance reports.

### 1.6 Operational services domains

- `transport`
- `library`
- `medicalRecords`
- `uploads`
- `storage`

These domains produce operational and exception-heavy reports that matter strongly to school administrators and nursery operations.

### 1.7 Reporting support already in the project

- `dashboard`
- `counters`
- `attendance-reports`

Important note:

- `dashboard` and `counters` are useful for KPI surfaces and lightweight summaries.
- They are not the full reporting architecture.
- The existing `attendance-reports` module is an implementation starting point, not the final reporting model for the whole system.

### 1.8 Future financial reporting note

The long-term project direction clearly includes student fees, wallets, payments, and related finance flows, but the finance domain is not yet a first-class implemented module in the current backend. Finance reporting belongs in the reporting roadmap, but it should not be built before the underlying finance ownership model is defined.

---

## 2. Reporting Layers

The system should use three reporting layers.

### 2.1 Layer A: Operational KPIs

Purpose:

- power dashboards
- support list pages and monitoring cards
- answer "what is happening now"

Typical outputs:

- counts
- current totals
- active vs inactive
- overdue counts
- exceptions requiring action

Primary sources:

- `counters`
- targeted lightweight aggregates
- bounded live queries

Examples:

- students absent today
- unread notifications
- overdue books
- active transport incidents

### 2.2 Layer B: Domain analytical reports

Purpose:

- provide module-specific analysis
- answer "what happened over a time window"
- support school admin and teacher operational review

Typical outputs:

- summaries
- trends
- breakdowns
- detailed filtered tables
- risk lists

Examples:

- class attendance trend
- exam results distribution by subject
- homework completion by class
- route punctuality by bus

### 2.3 Layer C: Cross-module executive reports

Purpose:

- connect multiple domains for real decision support
- answer "why is performance changing" and "where are the risks"

Typical outputs:

- multi-domain scorecards
- school health overviews
- risk and intervention lists
- cross-school comparison for owners and super-admins

Examples:

- student risk report: attendance + grades + homework + teacher notes
- school operations health: attendance + transport + medical + communication
- parent engagement report: notifications + messaging + student exceptions

### 2.4 Architecture rule

We will not start by building a generic report builder. We will build strong domain-owned reports first, then standardize the repeated contracts and utilities behind them.

---

## 3. Shared Reporting Foundations

### 3.1 Shared filters

The following filters should be normalized across report modules wherever relevant:

- `schoolId`
- `academicYearId`
- `termId`
- `gradeLevelId`
- `classId`
- `subjectId`
- `teacherId`
- `studentId`
- `parentId`
- `stageType`
- `status`
- `dateFrom`
- `dateTo`
- `search`
- `page`
- `limit`
- `sortBy`
- `sortOrder`

Rules:

- `schoolId` is mandatory for school-scoped reports unless the report is explicitly platform-wide.
- `dateFrom` and `dateTo` should be normalized to inclusive UTC-safe daily boundaries.
- reports must reject unbounded heavy date ranges by default.

### 3.2 Shared dimensions

The following dimensions should be treated as reporting dimensions across modules:

- school
- academic year
- term
- date
- week
- month
- stage type
- grade level
- class
- subject
- teacher
- student
- attendance context type
- activity
- route or bus
- library resource type
- medical alert type
- communication channel

### 3.3 Time grains

All report modules should converge on these time grains:

- day
- week
- month
- term
- academic year
- custom range

Rules:

- week must be defined consistently across the system
- term and academic year must always be resolved from canonical academic modules
- custom range must still enforce maximum window limits for heavy reports

### 3.4 Response contracts

Every report response should follow a common shape even if the data content differs:

```ts
type ReportResponse<TSummary, TBreakdown, TRow> = {
  metadata: {
    reportKey: string;
    generatedAt: string;
    scope: 'platform' | 'school' | 'teacher' | 'parent' | 'student';
    filtersApplied: Record<string, unknown>;
    timeGrain?: 'day' | 'week' | 'month' | 'term' | 'academicYear' | 'custom';
    cache?: {
      hit: boolean;
      ttlSeconds?: number;
    };
  };
  summary: TSummary;
  trend?: unknown[];
  breakdown?: TBreakdown[];
  rows?: TRow[];
  alerts?: Array<{
    level: 'info' | 'warning' | 'critical';
    code: string;
    message: string;
  }>;
};
```

Rules:

- `metadata.filtersApplied` is mandatory
- `summary` is mandatory
- `rows` is optional for heavy reports
- export endpoints should reuse the same filter model

### 3.5 Scoping rules

Scoping must happen before aggregation.

Reporting scope types:

- platform scope
- school scope
- teacher scope
- parent-child scope
- student self scope

Rules:

- parents only see linked children
- students only see self data
- teachers only see assigned academic scope unless explicitly elevated
- super-admin can view platform or school-specific reports
- platform reports must not be built from school-scoped endpoints pretending to be global

### 3.6 Ownership rules

- `attendance` owns academic attendance reporting
- `activity-attendance` owns activity attendance reporting
- finance reporting must wait for a real finance owner
- no two modules should own the same report semantics

---

## 4. Role-Based Reporting Matrix

### 4.1 Super-admin and school owner

Needs:

- school comparison
- operational health
- compliance and security exposure
- growth and adoption indicators
- top-risk schools or modules

Primary report families:

- executive operations
- security and audit
- communication adoption
- attendance and academic health summaries

### 4.2 School admin

Needs:

- day-to-day school operations visibility
- exception management
- academic performance oversight
- communication and safety awareness

Primary report families:

- attendance
- exams and grades
- homework
- transport
- medical
- library
- engagement

### 4.3 Teacher

Needs:

- class attendance
- subject performance
- homework completion
- upcoming exam and result readiness
- student intervention visibility

Primary report families:

- class attendance
- subject assessment
- homework compliance
- risk lists for assigned students

### 4.4 Parent

Needs:

- child attendance
- exam and grade summary
- homework completion
- transport status where applicable
- activity participation
- medical or school alerts where permitted

Primary report families:

- child attendance summary
- child academic progress summary
- child engagement summary

### 4.5 Student

Needs:

- self attendance
- self grades
- upcoming exams
- homework status
- activity participation where relevant

Primary report families:

- self attendance
- self academic progress
- self homework status

### 4.6 Nursery operations

Needs:

- daily check-in and check-out adherence
- attendance by room or stage
- guardian pickup risk patterns
- activity participation
- health or incident visibility

Primary report families:

- daily operational attendance
- stage-level attendance
- incident-linked attendance
- guardian communication exception lists

---

## 5. Report Taxonomy

Every report family should intentionally declare which of the following shapes it supports.

### 5.1 KPI

Single or small grouped metrics used in dashboards.

Examples:

- absent today
- average attendance this week
- overdue homework count

### 5.2 Summary

Short analytical result for a selected scope and period.

Examples:

- class attendance summary for this month
- exam results summary by subject

### 5.3 Trend

Time-series output over a selected time grain.

Examples:

- weekly attendance trend
- monthly homework completion trend

### 5.4 Breakdown

Grouped statistics by a dimension.

Examples:

- attendance by grade level
- exam results by class
- overdue books by stage

### 5.5 Detail tables

Filtered, paginated rows supporting operations and follow-up.

Examples:

- students with attendance under threshold
- overdue library borrow records
- unread or failed notification deliveries

### 5.6 Alerts and risk lists

Prioritized operational exception outputs.

Examples:

- chronic absence list
- at-risk students
- transport punctuality failures
- recurring medical incidents

### 5.7 Exports

Exports are not their own report family. They are alternate delivery formats for the same report contract.

Supported target formats later:

- CSV first
- Excel next if necessary
- PDF only for curated human-readable reports, not as the default export path

---

## 6. Recommended Report Modules in Execution Order

### 6.1 First implementation target

1. `attendance-reports`

Why first:

- `attendance` is already the canonical owner of academic attendance
- highest operational value across admin, teacher, parent, student, and nursery operations
- strongest reusable foundation for date filters, school scoping, and trend/breakdown patterns

### 6.2 Core implementation sequence

2. `exams-grades-reports`
3. `homework-reports`
4. `academic-operations-reports`

These modules collectively establish academic performance visibility after attendance.

### 6.3 High-value next sequence

5. `transport-reports`
6. `library-reports`
7. `medical-reports`
8. `engagement-reports`

These are valuable operational modules, but they should reuse the reporting foundations established by the academic reports.

### 6.4 Platform and governance sequence

9. `security-reports`
10. `audit-governance-reports`
11. `executive-multi-school-reports`

These matter strongly, but they should not define the base report semantics for the whole system.

### 6.5 Future financial sequence

12. `finance-fees-reports`

This must wait for a real finance domain owner such as fees, invoices, installments, payments, and adjustments.

---

## 7. Cross-Module Reports Roadmap

Cross-module reports should be introduced after the first domain-owned report families are stable.

### 7.1 Student risk and intervention

Inputs:

- attendance
- grades
- homework
- teacher-notes
- medical flags where policy allows

Outputs:

- risk score bands
- intervention lists
- trend deterioration signals

### 7.2 Class performance

Inputs:

- attendance
- exams
- grades
- homework
- teacher assignment coverage

Outputs:

- class health summary
- subject weakness hotspots
- students needing coordinated action

### 7.3 Teacher workload and delivery quality

Inputs:

- timetables
- attendance marking coverage
- homework issuance and grading turnaround
- exam and grade coverage

Outputs:

- workload summary
- completion and timeliness indicators
- exception lists

### 7.4 Parent engagement

Inputs:

- notifications
- announcements
- messaging
- child attendance or academic exceptions

Outputs:

- parent contactability
- engagement signals
- communication gaps by class or stage

### 7.5 School operations health

Inputs:

- attendance
- transport
- medical
- communications
- security exceptions

Outputs:

- daily health scorecard
- operational risk summary
- trend alerts

### 7.6 Nursery care continuity

Inputs:

- attendance
- activity-attendance
- messaging or notifications
- medical incidents

Outputs:

- stage-level operational readiness
- pickup and attendance exceptions
- participation and care continuity patterns

---

## 8. Performance and Aggregation Strategy

### 8.1 Query strategy classes

We should explicitly use three query strategies.

#### A. Live transactional query

Use when:

- detail tables are bounded
- date range is short
- scope is narrow

Examples:

- one student attendance detail
- one class homework exception list

#### B. Cached aggregate query

Use when:

- report powers dashboards or list summaries
- data changes frequently but not every millisecond
- result is reused often

Examples:

- school attendance overview
- unread messaging count
- overdue library count

#### C. Pre-aggregated summary table or scheduled aggregate

Use when:

- report is heavy
- compares long windows
- groups across multiple dimensions
- serves executive or multi-school use cases

Examples:

- school comparison over months
- long-range transport punctuality trends
- multi-term academic outcome trend

### 8.2 Aggregation ownership

- domain modules own the logic and source of truth
- shared reporting utilities may help with cache keys, date normalization, exports, and metadata
- aggregation logic should not drift into frontend code

### 8.3 Academic attendance reporting rule

All academic attendance reports must use `attendance` only.

They may segment by `contextType`:

- `DAILY_MOVEMENT`
- `CLASS_SESSION`

But they must not create separate reporting ownership for class attendance.

### 8.4 Activity attendance reporting rule

`activity-attendance` remains fully separate in its own report family.

It may appear in cross-module executive reports, but not as part of academic attendance ownership.

---

## 9. Caching and Pre-Aggregation Strategy

### 9.1 Cache policy by report type

- KPI cards: 30 to 120 seconds
- school summary reports: 2 to 10 minutes
- heavy trend reports: 5 to 15 minutes
- executive cross-school reports: scheduled materialization or longer cache

### 9.2 Cache key shape

Cache keys should include:

- report key
- scope
- schoolId
- role context if relevant
- normalized filter hash
- time grain

### 9.3 Pre-aggregation policy

Pre-aggregation should be introduced only for:

- reports that are slow under real bounded usage
- reports repeatedly requested with similar filters
- reports that need school-to-school comparison or long-range history

### 9.4 First wave recommendation

Do not start with broad pre-aggregation infrastructure.

Start with:

- clean live report queries
- small caching
- promote only proven heavy reports into pre-aggregated paths later

---

## 10. Risks and Anti-Patterns to Avoid

### 10.1 Building a generic report builder first

This is the wrong first move. It produces slow delivery, weak product semantics, and generic outputs that do not reflect school workflows.

### 10.2 Mixing activity attendance into academic attendance ownership

This breaks domain boundaries and will create inaccurate business reporting.

### 10.3 Letting every module invent its own filter vocabulary

This creates frontend inconsistency, backend duplication, and export chaos.

### 10.4 Post-filtering instead of pre-scoping

Role and school scope must be applied before aggregation to avoid leaks and incorrect totals.

### 10.5 Heavy raw ORM joins for all report types

This will not scale cleanly. Heavy report shapes should evolve into targeted read models or pre-aggregated paths when proven necessary.

### 10.6 Treating exports as the main product

The report semantics must be correct before CSV, Excel, or PDF becomes a focus.

### 10.7 Building finance reports before finance ownership exists

Student fee and payment reporting is important, but should wait for a real finance domain model.

### 10.8 Treating dashboard counters as full reports

`dashboard` and `counters` are supporting primitives, not replacements for analytical reports.

### 10.9 Allowing legacy documentation to define new architecture

Some existing module docs describe older or broader attendance assumptions. This blueprint overrides them where architecture decisions differ.

---

## 11. Final Recommendation for First Implementation Target

The first implementation target should be `attendance-reports`.

Reason:

- highest operational value
- strongest role coverage
- best architectural foundation for all later report modules
- aligns with current canonical ownership in `attendance`
- already has a backend module that can be reworked into the correct final reporting shape

The first reporting implementation should not try to solve every attendance report at once. It should establish the right report families, shared filter model, consistent contracts, and frontend navigation model for attendance reporting, then become the template for the rest of the reporting stack.

---

## 12. Attendance Reports Execution Plan

This section defines the exact execution plan for the first reporting implementation target.

### 12.1 Attendance report families

The first wave should cover academic attendance only.

#### Family A: School attendance overview

Audience:

- school admin
- super-admin at school scope

Outputs:

- attendance KPIs for selected window
- daily or weekly trend
- breakdown by context type
- breakdown by grade level and class
- chronic absence risk summary

#### Family B: Class attendance summary

Audience:

- school admin
- teachers for assigned classes

Outputs:

- class attendance rate
- student breakdown
- absent and late trend
- students under threshold
- session marking completeness where applicable

#### Family C: Student attendance summary

Audience:

- school admin
- teacher where assigned
- parent
- student self

Outputs:

- attendance summary
- absence and lateness counts
- trend by day or week
- recent attendance history
- threshold alerts

#### Family D: Daily movement operations

Audience:

- school admin
- nursery operations

Outputs:

- check-in and check-out summary
- late arrival
- missing checkout
- active session operational exceptions

#### Family E: Class session attendance

Audience:

- school admin
- teachers

Outputs:

- attendance by timetable session
- marking completion
- subject or teacher breakdown
- students with repeated session absences

#### Family F: Attendance risk lists

Audience:

- school admin
- teachers
- counselor or support roles later

Outputs:

- chronic absence list
- repeated lateness list
- attendance deterioration trend
- unresolved attendance exceptions

### 12.2 Exact backend endpoint families

The first implementation should use explicit endpoint families, not one generic endpoint for every future report.

Recommended endpoint families:

#### A. Overview endpoints

- `GET /attendance-reports/overview`
- `GET /attendance-reports/overview/trend`
- `GET /attendance-reports/overview/breakdown`

#### B. Class report endpoints

- `GET /attendance-reports/classes/:classId/summary`
- `GET /attendance-reports/classes/:classId/trend`
- `GET /attendance-reports/classes/:classId/students`
- `GET /attendance-reports/classes/:classId/risks`

#### C. Student report endpoints

- `GET /attendance-reports/students/:studentId/summary`
- `GET /attendance-reports/students/:studentId/trend`
- `GET /attendance-reports/students/:studentId/history`

#### D. Daily movement report endpoints

- `GET /attendance-reports/daily-movement/summary`
- `GET /attendance-reports/daily-movement/exceptions`

#### E. Class session report endpoints

- `GET /attendance-reports/class-sessions/summary`
- `GET /attendance-reports/class-sessions/by-timetable`
- `GET /attendance-reports/class-sessions/marking-completion`

#### F. Risk and alert endpoints

- `GET /attendance-reports/risks/chronic-absence`
- `GET /attendance-reports/risks/repeated-lateness`
- `GET /attendance-reports/risks/exceptions`

#### G. Export endpoints later

- `GET /attendance-reports/.../export.csv`

CSV export comes after the primary report responses are stable.

### 12.3 Exact filter model

The first attendance reports should share one normalized filter model:

```ts
type AttendanceReportFilters = {
  schoolId?: string;
  academicYearId?: string;
  termId?: string;
  gradeLevelId?: string;
  classId?: string;
  subjectId?: string;
  teacherId?: string;
  studentId?: string;
  timetableId?: string;
  contextType?: 'DAILY_MOVEMENT' | 'CLASS_SESSION';
  attendanceStatus?: 'Present' | 'Absent' | 'Late' | 'Excused';
  dateFrom: string;
  dateTo: string;
  timeGrain?: 'day' | 'week' | 'month';
  threshold?: number;
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
};
```

Rules:

- overview pages require `dateFrom` and `dateTo`
- class and student routes derive `classId` or `studentId` from route params, not only query strings
- `contextType` is required only where the report mixes daily movement and class session views
- page and limit apply only to detail rows and risk lists

### 12.4 Exact frontend page map

Frontend should not start with too many pages. Use one attendance reports area under admin with focused entry points.

#### Admin pages

- `/[locale]/admin/reports/attendance`
  - school overview
  - top KPIs
  - trend
  - risk snapshots
- `/[locale]/admin/reports/attendance/classes/[classId]`
  - class summary
  - class trend
  - student breakdown
  - class risk list
- `/[locale]/admin/reports/attendance/students/[studentId]`
  - student summary
  - trend
  - recent history
- `/[locale]/admin/reports/attendance/daily-movement`
  - operational daily movement summary
  - exception tables
- `/[locale]/admin/reports/attendance/class-sessions`
  - class session summary
  - by timetable
  - marking completion
- `/[locale]/admin/reports/attendance/risks`
  - chronic absence
  - repeated lateness
  - unresolved exceptions

#### Teacher pages

- `/[locale]/teacher/reports/attendance`
  - scoped overview for assigned classes
- `/[locale]/teacher/reports/attendance/classes/[classId]`
  - class attendance detail for assigned class
- `/[locale]/teacher/reports/attendance/students/[studentId]`
  - only when teacher has valid access

#### Parent pages

- `/[locale]/parent/reports/attendance/[studentId]`
  - child attendance summary and trend

#### Student pages

- `/[locale]/student/reports/attendance`
  - self attendance summary and recent history

### 12.5 Exact execution order

#### Build first

1. admin school attendance overview
2. class attendance summary
3. student attendance summary

These three establish the report contract, scoping, frontend reporting patterns, and KPI plus trend structure.

#### Build second

4. risk lists
5. daily movement operations
6. class session attendance reporting

This adds operational depth after the core summary surfaces are stable.

#### Build later in attendance reporting

7. teacher-scoped attendance report views
8. parent and student report views
9. exports
10. scheduled or pre-aggregated optimizations where proven necessary

### 12.6 What should be built first vs later

#### First wave

- school overview
- class summary
- student summary
- shared filter model
- summary plus trend plus bounded detail tables

#### Second wave

- chronic absence and repeated lateness lists
- daily movement exception reports
- class session marking completion and timetable views

#### Third wave

- parent and student simplified report pages
- exports
- saved filters or scheduled report delivery only if needed

### 12.7 Codebase-specific alignment notes

- Existing `attendance-reports` endpoints and docs are broader than the final blueprint and still reflect older attendance assumptions.
- Existing frontend attendance pages are operational attendance pages, not report pages.
- Reporting pages should live under `reports/attendance`, not be mixed into CRUD attendance list pages.
- `activity-attendance` reporting must be implemented later as its own module family.

---

## Final Position

This blueprint is the source of truth for reporting architecture until implementation begins.

If implementation decisions conflict with older attendance-report docs or ad hoc reporting ideas, this document wins unless a new architecture decision is explicitly approved.
