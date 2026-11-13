# Student creation entrypoint decision

`/admin/students/admission` is the single supported frontend entrypoint for new students.

It supports:

- profile only;
- enrollment in an academic year and grade without a class; and
- enrollment with class placement.

The admission service validates the combination, tenant ownership, duplicates, capacity, guardian links, idempotent retries, wallet initialization, and counters.

The legacy `POST /students` and `POST /students/with-user` APIs were removed after no active repository, test, seed, script, or documentation consumer was found. External consumers were not evidenced in this development workspace.

Deleted frontend artifacts: `src/app/[locale]/admin/students/new/page.tsx` and `src/features/students/components/CreateStudent.tsx`. Student create API methods and obsolete student-with-user DTO/response code were removed; edit, import, bulk, restore, and management operations remain separate.
