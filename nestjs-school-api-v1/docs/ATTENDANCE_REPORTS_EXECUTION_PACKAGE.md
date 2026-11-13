# Attendance Reports Execution Package

This document converts the approved reporting architecture blueprint into a practical team execution package for the first reporting implementation target: `attendance-reports`.

Source of truth alignment:

- Architecture source of truth: `nestjs-school-api-v1/docs/REPORTING_ARCHITECTURE_BLUEPRINT.md`
- Academic attendance owner: `attendance`
- Separate domain retained: `activity-attendance`

This package does not introduce code, endpoint implementation, or UI implementation. It defines the execution checklist and sprint structure the team should follow before coding starts.

---

## 1. Backend Implementation Checklist

### 1.1 Scope lock

Before coding begins, confirm the following are locked:

- `attendance` is the single owner of academic attendance reports.
- `activity-attendance` is out of scope for attendance reports and remains separate.
- first implementation target is academic attendance only.
- no cross-module report joins in the first implementation wave.
- no generic report builder abstraction in the first implementation wave.

### 1.2 Report families to implement

The backend scope for the first report module must be organized into these report families.

#### Family A: school attendance overview

Required outputs:

- KPI summary for selected date window
- overall attendance rate
- attendance trend
- breakdown by `contextType`
- breakdown by grade level and class
- top risk indicators

#### Family B: class attendance summary

Required outputs:

- class attendance summary
- absent and late counts
- attendance trend
- student breakdown table
- under-threshold students

#### Family C: student attendance summary

Required outputs:

- student attendance summary
- recent attendance history
- absence and lateness totals
- attendance trend
- threshold alerts

#### Family D: risk lists

Required outputs:

- chronic absence list
- repeated lateness list
- unresolved attendance exception list

#### Family E: daily movement operations

Required outputs for later wave:

- check-in and check-out summary
- late arrival summary
- missing checkout list
- active operational exceptions

#### Family F: class session attendance reports

Required outputs for later wave:

- session attendance summary
- attendance by timetable
- marking completion summary
- repeated session absence list

### 1.3 Endpoint families to prepare

The backend implementation should use explicit endpoint families, not one catch-all endpoint.

#### First-wave endpoint families

- `GET /attendance-reports/overview`
- `GET /attendance-reports/overview/trend`
- `GET /attendance-reports/overview/breakdown`
- `GET /attendance-reports/classes/:classId/summary`
- `GET /attendance-reports/classes/:classId/trend`
- `GET /attendance-reports/classes/:classId/students`
- `GET /attendance-reports/classes/:classId/risks`
- `GET /attendance-reports/students/:studentId/summary`
- `GET /attendance-reports/students/:studentId/trend`
- `GET /attendance-reports/students/:studentId/history`

#### Second-wave endpoint families

- `GET /attendance-reports/risks/chronic-absence`
- `GET /attendance-reports/risks/repeated-lateness`
- `GET /attendance-reports/risks/exceptions`
- `GET /attendance-reports/daily-movement/summary`
- `GET /attendance-reports/daily-movement/exceptions`
- `GET /attendance-reports/class-sessions/summary`
- `GET /attendance-reports/class-sessions/by-timetable`
- `GET /attendance-reports/class-sessions/marking-completion`

#### Later endpoint family

- export endpoints only after report semantics and performance are stable
- first export target should be CSV, not PDF

### 1.4 DTO and filter requirements

A shared report filter DTO family must be defined for attendance reports.

Required filter capabilities:

- `schoolId` where relevant for platform or elevated roles
- `academicYearId`
- `termId`
- `gradeLevelId`
- `classId`
- `subjectId`
- `teacherId`
- `studentId`
- `timetableId`
- `contextType` with allowed values:
  - `DAILY_MOVEMENT`
  - `CLASS_SESSION`
- `attendanceStatus`
- `dateFrom`
- `dateTo`
- `timeGrain`
- `threshold`
- pagination fields for table-style reports
- sorting fields for table-style reports

Validation requirements:

- reject invalid UUID filters early
- reject invalid or inverted date ranges
- enforce maximum range for heavy reports
- require route-derived scope identifiers such as `classId` and `studentId` where expected
- normalize `dateFrom` and `dateTo` before query execution

### 1.5 Service responsibilities

Service boundaries should stay explicit.

#### Controller responsibilities

- route mapping only
- auth decorators and scope decorators
- DTO binding and validation
- no business aggregation logic

#### Report service responsibilities

- orchestrate report family execution
- normalize filters and time windows
- enforce report-specific rules
- assemble response contract sections
- call aggregation/query services

#### Query service responsibilities

- build optimized read queries
- aggregate results from `attendance`
- support grouped summaries and trends
- resolve class or student reporting dimensions
- avoid mixing authorization logic into raw query shaping

#### Repository responsibilities

- bounded access to report-oriented data reads
- minimal, reusable low-level Prisma access
- no role logic
- no report formatting logic

#### Shared utility responsibilities

- date normalization
- time grain resolution
- threshold helper logic
- cache key construction
- response metadata helpers

### 1.6 Response contract requirements

Every attendance report response must include:

- `metadata`
- `summary`
- optional `trend`
- optional `breakdown`
- optional `rows`
- optional `alerts`

Mandatory metadata fields:

- `reportKey`
- `generatedAt`
- `scope`
- `filtersApplied`
- `timeGrain` where relevant

Rules:

- table and trend responses must still carry summary data
- response shape must remain consistent across school, class, and student report families
- do not return frontend-formatted strings from backend

### 1.7 Scoping and authorization rules

Scoping must be resolved before any aggregation logic runs.

Required access rules:

- school admin can access school-scoped attendance reports
- super-admin can access platform or school-scoped attendance reports, but only through explicit scope resolution
- teacher can access assigned class and student attendance report views only
- parent can access linked child attendance summary only
- student can access self attendance summary only

Required implementation checks:

- ensure route-level guards match report scope
- ensure teacher access validates assignment, not only school membership
- ensure parent access validates child linkage, not only same school
- ensure student self-report access cannot be widened by query manipulation

### 1.8 Performance, index, and caching checkpoints

Before implementation starts, confirm the following checkpoints are part of delivery review.

Query design checkpoints:

- use `attendance` only for academic attendance reporting
- support filtering by `contextType`
- avoid loading large raw record sets when grouped aggregation is enough
- keep overview reports date-bounded by default

Index checkpoints:

- `schoolId + attendanceDate`
- `schoolId + contextType + attendanceDate`
- `classId + attendanceDate` where access path requires it through joins or denormalized dimensions
- `studentId + attendanceDate`
- `timetableId + attendanceDate` for class session reporting where applicable

Caching checkpoints:

- short cache for overview KPIs and trend endpoints
- stable cache key includes report key + normalized filter set + role or scope context
- no cache for unbounded or highly personalized volatile tables unless justified

### 1.9 Backend verification checklist

Before marking a backend sprint complete, verify:

- DTO validation works for all required filters
- report scope cannot leak across school boundaries
- teacher, parent, and student access is correctly restricted
- `activity-attendance` is untouched
- summary totals match underlying bounded attendance queries
- trend buckets are stable and correctly ordered
- response contracts are consistent across endpoints
- indexes used by main report queries are acceptable
- cache behavior is correct where introduced
- Swagger docs are accurate for report filters and responses
- no legacy class-attendance ownership assumptions remain in attendance reports

---

## 2. Frontend Delivery Checklist

### 2.1 Page map

The first frontend delivery should use explicit attendance report pages under report-specific routes.

#### Admin pages

- `/[locale]/admin/reports/attendance`
- `/[locale]/admin/reports/attendance/classes/[classId]`
- `/[locale]/admin/reports/attendance/students/[studentId]`
- `/[locale]/admin/reports/attendance/risks`
- `/[locale]/admin/reports/attendance/daily-movement`
- `/[locale]/admin/reports/attendance/class-sessions`

#### Teacher pages

- `/[locale]/teacher/reports/attendance`
- `/[locale]/teacher/reports/attendance/classes/[classId]`
- `/[locale]/teacher/reports/attendance/students/[studentId]`

#### Parent pages

- `/[locale]/parent/reports/attendance/[studentId]`

#### Student pages

- `/[locale]/student/reports/attendance`

### 2.2 Hooks and API integration needs

Required frontend data layer work:

- typed attendance report API client
- typed filter models aligned with backend DTOs
- React Query hooks for overview, class, student, risk, daily movement, and class session report families
- shared query key strategy for report pages
- clear separation between operational attendance hooks and report hooks

Rules:

- do not reuse CRUD attendance list hooks for reports if the contract differs
- keep report query keys stable and filter-aware
- do not couple report pages to table-only data responses

### 2.3 Shared report UI blocks

The first attendance reports implementation should define reusable report UI blocks.

Required shared blocks:

- report page header
- KPI card row
- filter bar
- time grain selector where relevant
- summary panel
- trend chart container
- grouped breakdown panel
- risk list table
- report empty state
- report error state
- report loading skeleton
- export action slot for later, but not active in first wave

Rules:

- report UI blocks should be separate from CRUD list page components
- charts must be optional, not required for every report page
- KPI cards and summary blocks should accept typed data, not raw API response objects

### 2.4 Filter UX requirements

Required filter UX behavior:

- date range always visible on overview-like pages
- route-derived context pages such as class and student should not ask the user to re-select the same route context
- filters should be resettable
- active filters should be clearly visible
- invalid filter combinations should be blocked before request submission where possible
- role-restricted filters should not be shown when not applicable

Examples:

- admin overview page can show class, grade, term, and context type filters
- class page should not ask for class selection again
- student page should not ask for student selection again
- teacher page should only expose scoped filters allowed by backend access rules

### 2.5 Loading, empty, and error states

Every page must include:

- initial loading state
- refresh loading state
- empty state with context-aware message
- error state with retry path
- partial data tolerance where non-critical sections fail independently

Rules:

- empty state must distinguish between no data and missing filters
- loading state must not collapse page layout heavily
- error messages must be product-usable and not expose backend internals

### 2.6 Role-based page differences

Required role-based behavior:

- admin pages show broad school-level controls and deeper breakdowns
- teacher pages show assigned classes and student subsets only
- parent pages show child-friendly summary views, not admin-grade analytics
- student pages show self summary and recent history only

Rules:

- use route-level ownership and backend-enforced scope together
- avoid rendering hidden actions that backend will always reject
- keep teacher, parent, and student report surfaces simpler than admin pages

### 2.7 i18n requirements

Attendance reports frontend delivery must include:

- dedicated report translation namespaces
- consistent terminology for:
  - attendance
  - absence
  - lateness
  - daily movement
  - class session
  - chronic absence
  - repeated lateness
  - trend
  - breakdown
  - risk
- clean Arabic labels, not machine-shaped placeholders
- shared time grain labels
- role-specific page copy where needed

Rules:

- do not scatter report labels across unrelated namespaces
- do not copy CRUD attendance wording into reports without review
- ensure Arabic and English semantics match, not just literal words

### 2.8 Frontend verification checklist

Before marking a frontend sprint complete, verify:

- route structure matches the blueprint
- admin, teacher, parent, and student routes stay clearly separated
- API hooks match backend contracts exactly
- filter state is stable and serializable
- loading, empty, and error states exist on every page
- report pages remain distinct from CRUD attendance pages
- i18n keys exist in both English and Arabic
- no `activity-attendance` language appears in academic attendance report pages
- navigation entries are role-appropriate
- responsive behavior works on common dashboard breakpoints

---

## 3. Attendance Reports Sprint Plan

### Sprint 1: School Overview

#### Goal

Deliver the first admin-facing academic attendance report page with school-level KPIs, trend, and breakdowns.

#### Backend scope

- implement overview endpoint family
- define shared overview filter DTOs
- define overview response contract
- add school-scoped authorization rules for overview reports
- add short-lived cache for overview responses if query cost justifies it

#### Frontend scope

- build `/[locale]/admin/reports/attendance`
- implement filter bar for date range, term, grade, class, and context type where applicable
- render KPI summary, trend section, and grouped breakdowns
- implement loading, empty, and error states

#### Acceptance criteria

- admin can load school attendance overview successfully
- overview supports bounded date filtering
- summary and trend totals are internally consistent
- response and page follow the approved contracts and page map
- no `activity-attendance` data appears in the report

#### Dependencies

- stable `attendance` read access
- school scoping in auth and access layer
- agreed time grain behavior
- reusable chart container pattern on frontend

#### Risks

- overview queries becoming too broad without strict date bounds
- mixing operational dashboard semantics with report semantics
- under-specified Arabic terminology for new report labels

### Sprint 2: Class Summary

#### Goal

Deliver class-scoped attendance reports for admin and teacher use.

#### Backend scope

- implement class summary, trend, student table, and class risk endpoints
- enforce class access validation for teachers
- define class report DTO variants and route-param behavior
- optimize class and student aggregation reads

#### Frontend scope

- build `/[locale]/admin/reports/attendance/classes/[classId]`
- build `/[locale]/teacher/reports/attendance/classes/[classId]`
- render class summary, class trend, student breakdown, and under-threshold list
- enforce route-derived class context in filters

#### Acceptance criteria

- admin can open any valid school class report
- teacher can open only assigned class report views
- student breakdown rows and class summary totals align
- class route does not rely on generic CRUD attendance list components

#### Dependencies

- Sprint 1 response and filter patterns
- teacher-to-class access checks
- class and student dimension resolution from academic modules

#### Risks

- teacher authorization edge cases
- excessive payloads if student detail rows are not paginated or bounded
- route and filter duplication causing stale queries on frontend

### Sprint 3: Student Summary

#### Goal

Deliver student-scoped attendance reports usable by admin first, then structurally ready for parent and student views.

#### Backend scope

- implement student summary, trend, and history endpoints
- enforce student scope rules for admin, teacher, parent, and student
- define student report DTO variants and response contract
- ensure recent history reads stay bounded

#### Frontend scope

- build `/[locale]/admin/reports/attendance/students/[studentId]`
- prepare reusable student report layout for future parent and student surfaces
- render student summary, trend, recent history, and threshold alerts

#### Acceptance criteria

- admin can load student attendance report successfully
- report includes summary, trend, and bounded history
- response shape matches established attendance report contract
- report is reusable for future parent and student variants

#### Dependencies

- Sprint 1 and Sprint 2 response patterns
- parent-child linkage and student self-access rules ready in backend
- stable student identity and class linkage reads

#### Risks

- student privacy leakage if scoping is not enforced before query execution
- large history windows creating noisy or slow responses
- trying to support all roles at once instead of validating admin first

### Later Wave A: Risk Reports

#### Goal

Introduce risk-focused attendance lists after school, class, and student summary families are stable.

#### Backend scope

- chronic absence endpoint
- repeated lateness endpoint
- unresolved exception endpoint
- threshold and sorting rules

#### Frontend scope

- build `/[locale]/admin/reports/attendance/risks`
- render prioritized tables and risk-focused filters

#### Acceptance criteria

- risk lists are scoped, bounded, and operationally actionable
- threshold logic is explicit and not hard-coded in frontend only

#### Dependencies

- prior summary report filters and response semantics
- agreed attendance risk thresholds

#### Risks

- threshold disagreements between product and implementation
- overloading risk lists with too many dimensions too early

### Later Wave B: Daily Movement Reports

#### Goal

Add operational reporting for daily movement after academic summary reports are stable.

#### Backend scope

- daily movement summary endpoint
- daily movement exceptions endpoint
- missing checkout logic
- late arrival logic

#### Frontend scope

- build `/[locale]/admin/reports/attendance/daily-movement`
- render movement-focused KPIs and exception tables

#### Acceptance criteria

- daily movement reports remain clearly separated from class session reporting
- nursery and school operations can use the page operationally

#### Dependencies

- reliable `DAILY_MOVEMENT` data quality
- agreed exception semantics

#### Risks

- blending real-time operations and historical reporting without clear separation
- weak distinction between admin attendance pages and report pages

### Later Wave C: Class Session Reports

#### Goal

Add class session reporting for academic session attendance and marking completeness.

#### Backend scope

- class session summary endpoint
- by-timetable endpoint
- marking completeness endpoint
- timetable and teacher grouping rules

#### Frontend scope

- build `/[locale]/admin/reports/attendance/class-sessions`
- add timetable-based filters and grouped tables

#### Acceptance criteria

- class session reporting uses `attendance` with `contextType=CLASS_SESSION`
- no separate class-attendance ownership assumptions remain
- timetable grouping is correct and understandable to admins and teachers

#### Dependencies

- stable `CLASS_SESSION` attendance usage in backend
- timetable, subject, and teacher dimension joins validated

#### Risks

- timetable dimension drift
- over-complicated grouping in first pass
- performance issues if timetable grouping is not bounded

#### Technical note

- During Sprint 6 recovery, `src/modules/academics/attendance-reports/attendance-reports.service.ts` was restored from the compiled `dist` output because the source file became empty and Git was not available in the environment.
- The module is functionally complete and verified, but a later light cleanup pass may be scheduled to convert the recovered service file back into a cleaner hand-maintained TypeScript source without changing behavior or contracts.

---

## 4. Final Recommendation Before Coding

Before writing attendance report code, the team should do exactly this:

1. align on the execution package and freeze the first-wave scope
2. define the shared attendance report DTO and response contract family on paper first
3. confirm authorization rules per role and route family
4. confirm bounded date range rules and cache policy
5. confirm frontend route map and shared report block inventory
6. then start Sprint 1 only

Most important discipline rules:

- do not mix academic attendance and activity attendance
- do not start with exports
- do not start with a generic reporting engine
- do not blur operational attendance CRUD pages with report pages
- do not widen role access before scoping rules are proven

The clean path is:

- Sprint 1 school overview
- Sprint 2 class summary
- Sprint 3 student summary
- then risk lists
- then daily movement
- then class session reporting
