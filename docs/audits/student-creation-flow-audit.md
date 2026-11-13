# Student creation flow audit

## Flow map

| Entry point | Frontend/API | Records and behavior | Classification |
| --- | --- | --- | --- |
| `/admin/students/new` | Removed | No longer exists; development has one student-creation route | Removed |
| `/admin/students/admission` | Guided wizard → `POST /student-admissions` | Creates user and student transactionally; optionally creates academic enrollment, class placement, and guardian links; duplicate check and idempotency | Canonical |
| `POST /student-admissions` | `StudentAdmissionService` | Canonical creation use case | Active |

The two frontend forms duplicated student identity, grade, class, and user creation, but their validation and transaction boundaries differed. The admission flow additionally handles profile-only creation, classless enrollment, guardians, duplicate signals, tenant checks, and retry keys.

## Consolidation

`/admin/students/admission` is the only frontend creation route. The old frontend route and both legacy backend creation endpoints were removed after repository, test, seed, script, and documentation searches found no active consumer.

## Backend follow-up

Wallet initialization and student counters now run inside the admission transaction. Password notification was not moved because no active student endpoint consumer or notification contract remains; the admission flow creates the account with a generated internal password and does not expose credentials.

## Final verification

- Frontend route validator: passed; `/admin/students/new` and its redirect do not exist.
- Frontend navigation, i18n, TypeScript, lint, and production build: passed; lint has 27 pre-existing warnings and no errors.
- Backend focused lint and build: passed.
- Backend full unit suite: 54 suites and 296 tests passed.
- Prisma Client generation: passed; the development database reports all 26 migrations applied.
