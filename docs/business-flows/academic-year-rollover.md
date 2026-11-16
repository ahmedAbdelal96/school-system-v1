# Academic-Year Rollover

## Normal administrator flow

1. Review the current active year and its terms.
2. Close the current year explicitly after operational work is complete.
3. Create the next year as `draft` or `active`, using non-overlapping dates. The supported rollover helper is idempotent and returns an existing exact draft candidate on retry; it never closes or activates the source.
4. Add non-overlapping terms contained by the new year.
5. Activate the new year only after checking that no other active year exists for the school.
6. Select the new year explicitly in timetable, attendance, exam, homework/material, report, and finance workflows where a year is required.

The system does not silently close a year, switch the current year, clone data, or migrate dependent records. The existing rollover helper should be treated as a convenience for creating a candidate year, not as permission to bypass lifecycle validation; it requires a follow-up review before being used as an automated job.

## Protected operations

- A year with grades, student-year assignments, student-subject assignments, timetables, exams, calendar records, or terms cannot be deleted.
- A term with timetables or fee invoices cannot be deleted, moved, or have its dates changed.
- A year or term with dependent data cannot have its dates changed or be moved across schools.
- Closing preserves data. Reopening is explicit and cannot violate the one-active-year rule.

## Inconsistent-data backfill plan

Before applying the lifecycle unique index, run a read-only audit grouped by school for:

- duplicate active years;
- overlapping non-deleted years;
- terms whose school differs from the year school;
- terms outside their year dates or overlapping sibling terms;
- unknown/null statuses;
- deleted years/terms with active dependent records.

For each conflict, an authorized administrator must choose the canonical record, correct dates/statuses, or preserve a record as archived. Do not delete or auto-close rows during backfill. Record the decision and rerun the audit until the unique-index precondition passes.
