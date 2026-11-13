## Phase 05 – Attendance & Calendar

Purpose: Track attendance and academic dates.

### Models

Attendance, ClassAttendance, AcademicCalendar

### Modules

Attendance, AcademicCalendar

### Build Sequence

1. AcademicCalendar CRUD (terms, holidays, events per school)
2. ClassAttendance (per session) and aggregated Attendance per student/day
3. Reporting endpoints (absence rates, tardiness)

### Cross-Cutting

- Timetable integration; teacher permissions; bulk import

### Exit Criteria

- Daily and class attendance operational with summaries

### Verification

- Mark attendance for a class; check student/day aggregates
