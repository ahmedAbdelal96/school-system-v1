# School Setup Foundation

## Purpose

School setup is a guided layer over the existing school, academic-year, grade-level, class, and grading-scale APIs. It stores progress in `SchoolSettings` and evaluates readiness from live records; it does not create a second settings or academic system.

## Minimum operational configuration

A school is operational when it has:

1. A school name and basic identity.
2. One active academic year with at least one active term inside it.
3. At least one grade level and one class.
4. A grading scale with an item when exams are enabled.

Locale, timezone, currency, working days, school-day times, period defaults, and module choices have safe defaults and can be refined later. Setup completion never auto-activates an incomplete academic year.

## User flow

The Admin opens `/admin/school-setup` and works through six lightweight steps: identity, calendar, structure, grading, modules, and review. Identity, calendar defaults, and module flags save directly. Structure and grading open the existing managers so their server validation, bulk actions, and lifecycle rules remain authoritative. Save-and-continue is retry-safe; optional steps can be skipped and revisited.

The review step shows readiness checks and only enables “complete” when required checks pass. The compact settings dashboard is the same setup screen, with progress persisted on the server.

## Localization and accessibility

The flow has Arabic and English message files, uses the application locale and direction, keeps native form controls keyboard accessible, and uses responsive grid/layout patterns for tablet and mobile widths.
