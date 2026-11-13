# Decision: school configuration model

## Decision

Keep school configuration in `SchoolSettings` and add only setup lifecycle metadata and schedule defaults. Store completed step names and the last-save timestamp in a small JSON progress value. Compute readiness from current database records instead of storing a second copy of academic state.

## Why

This supports resume, safe retries, and partial completion without introducing a setup aggregate that would compete with academic-year, term, grade-level, class, or grading-scale services. Existing unique constraints and service validation remain responsible for duplicate prevention.

## Guardrails

- Setup endpoints are Admin/Superadmin and tenant-scoped.
- A school user cannot target another school.
- Completion fails if the required identity, calendar, structure, or enabled-exams grading checks are missing.
- Optional module and schedule differences remain configurable and defaulted.
- No automatic year switching, term closing, or activation is performed.

## Deferred

Bulk creation templates for a complete school structure, logo upload inside the wizard, and advanced period/timetable generation remain in existing specialist screens until their contracts can be reused without duplicating behavior.
