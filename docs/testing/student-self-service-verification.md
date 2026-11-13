# Student Self-Service Verification

## Automated checks

```text
npx prisma validate
npx prisma migrate status
npx prisma generate
npx jest --config=jest.config.ts --runInBand src/modules/people/students/self-service/student-self.service.spec.ts
npx eslint src/modules/people/students/self-service src/app.module.ts
npm run build
```

The focused suite covers exact authenticated-user/school resolution, missing-link rejection, selected-year enrollment rejection, and the bounded attendance date range.

## Required authorization matrix

Before mobile release, execute with isolated development accounts:

| Actor | School | Expected |
|---|---|---|
| Student A | School A | Can read A’s self routes |
| Student A | School A | Cannot read Student B’s resource IDs |
| Student A | School A | Cannot read School B resources |
| Unlinked user | School A | Receives `403` from every self route |

The matrix must cover attendance, grades, homework, materials, finance, complaints, activities, notifications, payment intents, and wallet. A live authenticated browser/mobile smoke test is still required; credentials and tokens must not be written to documentation.

## M3.1 verification record

Environment checks passed for the local development PostgreSQL database (`localhost`,
`smart_school_system`, `NODE_ENV=development`). The live Swagger inventory showed one
owner for every `/students/me/finance/*` route: `StudentSelfController`.

The authenticated fixture matrix covered A/B/C profile and academic self-service reads,
finance summary/invoices/installments/payments/ledger, wallet read, notifications, and
complaint creation/list/detail. A, B, and C could only resolve their own Student
identity. A could not read another student's or School B's invoice. A could read its
own complaint; B and C received `404` for that complaint. Pagination, maximum-limit
rejection, date-range rejection, and foreign academic-year rejection were verified on
representative routes. Complaint categories intentionally remain an unpaginated lookup
array.

## M3.2 ownership verification record

Environment checks passed before mutation: `NODE_ENV=development`, PostgreSQL host
`localhost`/IPv6 loopback, database `smart_school_system`, port `5432`, and migrations
up to date. Three isolated authenticated accounts were created temporarily: Student A
and Student B in School A, and Student C in School B. A payable invoice and one homework
per school were created only for the fixture and removed after the run.

| Scenario | Result |
|---|---|
| Student A creates a payment intent | `201` |
| Student A repeats the same payment-intent request | `201`, same intent ID |
| Student A reads its payment intent | `200` |
| Student B reads/confirms A's intent | `403` |
| Student C reads/confirms A's intent | `404` |
| Student A targets a foreign invoice | `404` |
| Student A submits its homework | `201` |
| Student A reads its submission | `200` |
| Student B or C reads A's submission | `404` |
| Student A submits the same homework again | `409` |
| Student A submits School B homework | `404` |
| Compatibility payment-intent reads by B/C | `403` / `404` |

The run used independent authenticated requests against the running development API,
not mocked ownership or database behavior. Cleanup verification found zero fixture users,
students, enrollments, invoices, homework rows, or submissions. Phase M3 child-resource
ownership is therefore **CLOSED**; confirmation of the owner's payment intent was not
executed because it would create a financial payment mutation and the proof target was
ownership and idempotent intent creation.

The repeatable proof is captured in
`nestjs-school-api-v1/test/integration/student-self-service-ownership.integration.spec.ts`.
It is opt-in and requires `RUN_STUDENT_SELF_OWNERSHIP_INTEGRATION=true`; the test itself
rejects non-local/non-development database targets before creating fixtures.
