# Student Placement Dependent Query Audit

## Scope and classification

The audit searched student class/grade summary reads, Prisma relation filters, reports, background notification handlers, and raw-query call sites across attendance, grades, exams, timetables, homework/materials, reports, finance, parent dashboards, and notifications.

### Correct current-placement usage

- Student list/profile summaries and parent/child dashboards display the current summary placement.
- Teacher access checks for current roster and grade entry validate the current class.
- Upcoming homework/exam access without an academic-year selector intentionally follows the current placement.
- Notification handlers resolve recipients from the current class event target.
- Placement capacity and roster APIs use assigned `StudentAcademicYears` rows for the selected year.

### Correct historical usage

- Grades and exams store `academicYearId` and `classId`; class/year report queries generally use those record fields.
- Timetables store academic year, term, and class; attendance class-session queries use timetable context.
- Fee invoices store academic year/term and their own financial structure/class fields.
- Homework and library records use their own homework/book/assignment context; they do not rewrite records after placement.

### Confirmed unsafe historical inference corrected

1. `src/modules/academics/attendance-reports/attendance-reports.service.ts` filtered class-session attendance through `Students.classId` and `Students.gradeLevelId`. Historical class-session filters now use the attendance timetable’s academic year/class and timetable class grade relation. Student summary filtering remains explicit only for daily movement, which is documented as current-placement behavior because the daily movement schema has no historical class snapshot.
2. `src/modules/academics/exams-reports/exams-reports.service.ts` selected a student’s current class before applying an optional historical academic-year filter. It now resolves class from `StudentAcademicYears` for the selected year and uses that class for the report and teacher access check.

### Unclear or requiring follow-up integration coverage

- Daily movement attendance records have no class snapshot; `locationId` is not consistently a class identifier. Historical class display cannot be made reliable without a schema/product decision.
- Medical and library reports display current student grade/class because those records do not carry academic-year/class snapshots.
- Some student statistics and dashboard summaries intentionally represent current placement, but their API contracts should state that explicitly.
- Finance creation flows resolve current structure when creating future invoices; issued invoices retain their own stored academic context. A separate billing-policy review is still required.
- Raw SQL searches found no placement-specific historical query that bypasses tenant school scope; broader SQL/report coverage still merits integration tests.

## Regression coverage

- Attendance report tests verify historical class-session filters do not use current student class and that daily movement remains explicitly current-placement based.
- Exam report tests verify selected-year placement resolves from `StudentAcademicYears` rather than the current summary class.
- Existing tenant and placement tests remain passing.
