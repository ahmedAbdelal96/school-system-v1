# Student Placement Concurrency Proof

## Database identity

The proof was run only after verifying:

- `NODE_ENV=development`
- host `localhost`
- port `5432`
- database `smart_school_system`
- no remote or production URL

The test refuses any other database path and uses an isolated deterministic school. It does not reset, truncate, or reseed the database.

## Test design

Three independent Prisma clients are used: one setup/verification client and two command clients. The command clients invoke the real `StudentPlacementService`, real PostgreSQL transactions, row locks, capacity counts, enrollment updates, summary updates, and history inserts. Cache and audit side effects are no-ops because the proof targets database concurrency.

Scenarios:

1. Two different pending students race for the final seat. Exactly one succeeds and the other receives `Selected class is at capacity`.
2. Two overlapping bulk assignments race for the same one-seat class. Exactly one batch succeeds and the other fails; no batch partially commits.
3. Final enrollment, placement status, student summary, occupancy, and history are read from PostgreSQL after both transactions finish.

## Result

Both scenarios passed. Final occupancy was `1`, never greater than `maxStudents=1`. Failed transactions left their student enrollment pending, their summary class unchanged, and no movement-history row.

Command:

```text
$env:NODE_ENV='development'
$env:DATABASE_URL='postgresql://...@localhost:5432/smart_school_system?schema=public'
$env:RUN_PLACEMENT_CONCURRENCY_INTEGRATION='true'
npx jest --config=jest.config.ts test/integration/student-placement-concurrency.integration.spec.ts --runInBand
```

Result: 1 suite passed, 2 tests passed.
