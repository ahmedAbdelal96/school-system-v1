# Feature PRD: Employee Command Center & Workday Intelligence Platform

## 1. Executive Summary & Problem Statement
Currently in the Smart School Platform:
- Executive users have high-level risk visibility (`Executive Dashboard`).
- The intelligence engine discovers risks and trends (`Operational Intelligence Center`).
- The intervention engine orchestrates institutional workflows (`InterventionEngineService`).

However, front-line school employees (Teachers, Finance Officers, Academic Counselors, Registrars, and Principals) still face fragmented operational workflows:
- Teachers check attendance, grading queues, and homework separately.
- Finance officers check invoices, overdue accounts, and installment waivers separately.
- Counselors check truancy, failing grades, and parent meetings across disconnected views.
- Registrars inspect admissions and class placements separately.

The **Employee Command Center & Workday Intelligence Platform** provides every school employee with a unified, personal workday execution cockpit that answers:
> **"What do I need to do today, what is my priority, and what requires my immediate action?"**

---

## 2. Business Objectives & Core Principles
- **Zero UI Duplication (`ARCH-DASH-001`):** Extend existing intelligence architecture and reuse canonical design system components (`KpiCard`, `RiskCenterCard`, `IntelligenceCard`, `ActionToolbar`, `ActivityTimeline`, `DataTableWidget`).
- **Role-Aware Personalization:** Automatically customize the workspace according to employee persona (`Teacher`, `Finance Officer`, `Counselor`, `Registrar`, `Principal`).
- **Dynamic Priority Scoring (0–100):** Synthesize severity, SLA urgency, business impact, and historical success probability into a single transparent score.
- **Closed-Loop Integration:** Connect every task completion to `InterventionOutcomeService` to measure before/after results and feed continuous learning datasets.

---

## 3. Detailed Specifications

### A. Personal Work Queue Engine (`EmployeeWorkQueueService`)
Organizes work into 4 clear operational buckets:
1. **Critical Tasks:** High-priority items requiring immediate action or with impending SLA violations.
2. **Due Today:** Tasks scheduled or expected to finish within the current school day.
3. **Upcoming:** Follow-up milestones, scheduled meetings, and upcoming deadlines.
4. **Completed:** Historical trace of resolved tasks for the day.

### B. Role-Based Work Intelligence

| Role | Core Workday Focus | Key Integrated Signals & Actions |
| :--- | :--- | :--- |
| **Teacher** | Classroom learning & assessment | Attendance pending, homework grading queue, failing subject grades, assigned student risks. |
| **Finance Officer** | Tuition velocity & revenue assurance | Invoices overdue >60 days, sibling policy waivers, failed payments, installment agreements. |
| **Academic Counselor** | Student wellbeing & retention | Academic support interventions, chronic absence follow-up, parent alignment conferences. |
| **Registrar** | Campus admissions & enrollment | Unplaced section assignments, incomplete admission documents, cohort balancing. |
| **Principal** | Institutional leadership & governance | Escalated interventions, campus risk alerts, department SLA violations. |

### C. Smart Priority Ranking (`PriorityScoringService`)
$$\text{Priority Score} (0-100) = (\text{Severity Base}) + (\text{SLA Urgency Weight}) + (\text{Business Impact}) + (\text{Historical Multiplier})$$

### D. Daily Work Brief (`DailyBriefService`)
Generates personalized bilingual morning briefings (e.g. *"Good morning Sarah. Today you have 2 class rosters awaiting attendance, 14 assignments in your grading queue, and 2 at-risk students requiring counselor check-in."*).

### E. Workload Analytics (`WorkloadAnalyticsService`)
Calculates employee execution velocity:
- `pendingTasksCount`
- `criticalCount`
- `completedTodayCount`
- `avgResponseMinutes`
- `workdayProgressPct` (0–100%)

---

## 4. API Endpoints

- `GET /employee/workspace` &mdash; Personalized workday brief, priority queue, and workload telemetry.
- `GET /employee/tasks` &mdash; Query tasks by status bucket (`CRITICAL`, `DUE_TODAY`, `UPCOMING`, `COMPLETED`).
- `POST /employee/tasks/:id/complete` &mdash; Complete task with resolution notes and optional outcome metrics.
- `POST /employee/tasks/:id/comment` &mdash; Add internal audit comment / execution note.
- `GET /employee/performance` &mdash; Personal response speed, completion rates, and effectiveness score.

---

## 5. Security & Multi-Tenancy
- Strict `schoolId` multi-tenant isolation.
- Scoped to authenticated user (`user.sub`).
- Role-based permissions and financial masking.
