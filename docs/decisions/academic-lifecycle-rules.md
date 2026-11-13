# Decision: Academic Lifecycle Rules

## Decision

Use application-level lifecycle validation backed by a database partial unique index for the strongest practical invariant: one non-deleted active academic year per school.

Statuses remain database strings for compatibility with existing data, but API DTOs and lifecycle helpers expose the typed set `draft`, `active`, `closed`, and `archived`.

## Rationale

Changing the existing columns to Prisma enums would make the migration more invasive and could reject legacy values before they are audited. The typed application boundary gives administrators clear behavior now while preserving valid rows. Date overlap checks run before writes and are wrapped in transactions; the new date indexes make those checks predictable. The unique partial index closes the most important concurrent-write race for active years.

## Explicit non-goals

- No automatic rollover, auto-close, or implicit current-year switching.
- No destructive cleanup or automatic backfill of inconsistent data.
- No redesign of timetable, attendance, exams, grades, homework/materials, reports, or finance modules.
- No attempt to invent academic-year foreign keys for finance or content records that currently lack them.

## Follow-up

Add integration tests against a real PostgreSQL database for the partial unique index and concurrent overlap creation. Audit and incrementally standardize dependent modules that still resolve academic context locally.
