# Student Placement Source of Truth

## Model

`StudentAcademicYears` owns placement for one student and academic year. Its required `gradeLevelId`, optional `classId`, and constrained `placementStatus` (`pending` or `assigned`) are authoritative. `Students.gradeLevelId` and `Students.classId` are compatibility/current-summary values and may be changed only by placement or a separate promotion workflow.

`StudentPlacementHistory` is append-only movement/progression history containing school, student, academic year, grade, previous/new class, action (`assign`, `move`, `remove`, `promote`), reason, effective date, actor, and timestamp. The forward migration `20261116100000_allow_promotion_history_action` keeps the database check constraint aligned with the existing promotion workflow.

`Students.gradeLevelId` and `Students.classId` are updated only when the affected academic year is the non-deleted `active` year whose dates contain today. Historical corrections and future-year preparation update only `StudentAcademicYears`; they must not replace the current operational summary.

Operational reads must not assume that the compatibility projection is current. The canonical read resolver first obtains the school's date-effective active academic year in the configured school timezone, then reads the student's non-terminal enrollment for that year from `StudentAcademicYears`. Admin student lists/search/profile, parent child overviews, teacher rosters, and dashboard counts use this resolver or an equivalent school-scoped enrollment predicate. A missing current-year enrollment is an explicit unassigned state; a future or historical enrollment never auto-promotes or reactivates a student.

## Transaction sequence

1. Validate school, year, grade, class, enrollment, state, and effective date.
2. Lock the target class row with PostgreSQL `FOR UPDATE`.
3. Lock affected enrollment rows and revalidate them.
4. Count assigned enrollments for the selected year/class and reject overflow.
5. Update enrollment and, only for the current academic year, the student summary projection together.
6. Insert movement history and commit.
7. Invalidate student/class caches and write an audit event.

Bulk assignment uses the same sequence for every student and rolls back the entire batch on any failure. Locking the class row serializes competing assignments to that class.

## API surface

`/student-placements/pending` lists pending year/grade enrollments. `/classes` returns occupancy, capacity, and remaining seats. Student enrollment and history have dedicated read endpoints. Assign, move, remove, and bulk-assign are the only placement commands.

## Migration safety

The additive migration normalizes null/unknown placement states to `pending`, adds the status check, adds and backfills `gradeLevelId` from student or class summaries, and aborts if a row cannot be backfilled. It creates the history table and indexes without resetting the database or rewriting attendance, grades, finance, or other historical records.

## Boundaries and risks

Grade-level and academic-year changes are not class movement. A follow-up audit is required wherever a dependent report or workflow infers historical class solely from `Students.classId`.

## Concurrency proof

`test/integration/student-placement-concurrency.integration.spec.ts` uses three independent Prisma clients against the verified local development database. It creates an isolated school, year, grade, class, and pending enrollments, runs concurrent commands, verifies the final rows and history, then removes only the isolated records.

The proof passed for both a one-seat assign race and overlapping one-student bulk assignments. Each produced exactly one success and one capacity conflict, final occupancy of one, one assigned enrollment, one synchronized student summary, one movement-history row, and no partial failed write.

The same proof now includes concurrent promotion retries: exactly one target-year enrollment and one `promote` history row are committed, the source-year enrollment remains intact, and the other request receives a conflict/eligibility failure after the student row lock.
