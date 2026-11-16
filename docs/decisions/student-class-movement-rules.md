# Student Class Movement Rules

## Confirmed rules

1. Every command is scoped to one school, academic year, grade, enrollment, and target class.
2. The target class must belong to the same school and selected grade.
3. The enrollment must belong to the selected school/year and match the selected grade.
4. `placementStatus` is non-null and constrained to `pending` or `assigned`.
5. Assign is allowed only from `pending` to `assigned`.
6. Move is allowed only from `assigned` to a different class in the same year and grade.
7. Remove requires an existing class, reason, and effective date, then returns the enrollment to `pending`.
8. Move and remove effective dates must be inside the academic year; assignment dates default to the year start when omitted.
9. Duplicate, no-op, cross-school, cross-grade, missing-enrollment, and capacity-overflow commands are rejected.
10. Bulk assignment is all-or-nothing.
11. Grade/year changes are not class moves and require separate commands and review.
12. Every command updates `StudentAcademicYears` in one transaction. The compatible `Students` summary fields are updated only when the selected year is the current active year containing today; historical and future-year commands never overwrite that projection.
13. Every command writes immutable movement history with actor, school, year, grade, action, reason, effective date, and before/after classes. Promotion history uses the `promote` action.

## Concurrency decision

The target `Classes` row is locked with PostgreSQL `FOR UPDATE` before occupancy is counted. Affected enrollment rows are then locked and revalidated. This serializes competing placements for the same class and prevents capacity overbooking without trusting advisory capacity endpoints.

The affected student row is also locked in deterministic order before lifecycle/placement state is re-read. This serializes enrollment, placement, promotion, status, and deletion commands for the same student.

## Migration decision

The additive migration normalizes null/unknown placement states to `pending`, adds the status check, adds and backfills required `gradeLevelId` values from student/class summaries, and aborts if a row cannot be backfilled. It creates the history table and indexes without resetting data or rewriting historical academic records.

The forward-only `20261116100000_allow_promotion_history_action` migration widens the existing history action check to include `promote`; no applied migration is edited.

## Follow-up decisions

- Whether active enrollments across different academic years need a separate global uniqueness policy.
- Whether company-level users need a separate validated cross-school placement workflow.
- Which dependent reports still infer historical class only from `Students.classId`.
- Whether the passing two-connection concurrency proof should become a required CI integration job before frontend rollout.

## Dependent-query decision

Historical queries must use stored academic-year/class or timetable context. The attendance class-session report and student exam report now follow this rule. Daily movement, medical, library, and current dashboard class displays remain explicitly current/unclear because their underlying records do not consistently store a historical class snapshot; they are not silently presented as historical placement truth.
