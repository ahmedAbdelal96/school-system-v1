# Module and Product Baseline

## Status scale

- **Implemented surface:** controller/module exists and frontend has corresponding route or API surface.
- **Backend-only:** backend code exists but no matching dashboard surface was verified.
- **UI/API surface:** frontend files exist; runtime completion still depends on backend behavior and tests.
- **Partial/uncertain:** code or tests indicate incomplete wiring, duplicated logic, or failed verification.

## Confirmed inventory

| Area | Current evidence | Baseline status |
|---|---|---|
| Authentication | Login, refresh, logout, sessions, persona switch, password change, health endpoint | Implemented surface |
| Schools/platform | School CRUD, logo upload, restore/soft delete, stats, email-domain policy | Implemented surface; broader settings are not exposed as a complete product surface |
| People | Students, teachers, parents, staff/persona models | Implemented surface with role/persona-specific flows |
| Academic foundation | Years, terms, calendar, grade levels, classes, subjects, assignments, timetables | Implemented surface |
| Learning | Exams, results, grades, grading scales, homework, materials, teacher notes | Implemented surface; test and wiring inconsistencies remain |
| Attendance | Unified attendance, class attendance, device/NFC paths, reports, realtime gateway | Implemented surface; multiple historical paths increase complexity |
| Engagement | Announcements, events, activities, messaging, notifications, engagement reports | Implemented surface; notification module is registered twice in `AppModule` |
| Operations | Transport, library, medical records, fees/finance, ledger, wallets, cafeteria, NFC/devices, uploads | Broad active surface; many files are uncommitted and health verification is incomplete |
| Reporting | Academic, attendance, exams, homework, engagement, transport, library, medical, finance, security reports | Implemented backend/UI surfaces |

The word “implemented” here means present and wired at code level. It does not mean production-complete, fully permissioned, or fully tested.

## Frontend role surfaces

The App Router contains separate admin, teacher, parent, student, driver, and super-admin areas. Navigation validation currently passes and configured navigation paths map to app routes.

## Product configuration

The Prisma schema contains `SchoolSettings`, `SchoolModule`, and `SchoolEmailDomains`. Verified application behavior currently reads and updates the email-domain policy and domain list through school endpoints. A complete school-settings UI/API for timezone, locale, currency, date/time formats, and all feature flags was not verified. Treat those fields as schema capability, not as a confirmed end-to-end product capability.
