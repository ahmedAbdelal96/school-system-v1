# Student Self-Service API Architecture

## Identity resolution

The self-service controller receives only the authenticated user context and effective school context. `StudentSelfService.resolveStudent` queries:

```text
Users.id (JWT sub) + effective school
        ↓
one non-deleted Students row
```

Zero rows or more than one row is rejected with `403`. The resolver never falls back to a request `studentId`, `schoolId`, enrollment ID, invoice ID, or class ID.

## Adapters and reused domains

The self-service service is an API adapter, not a second domain implementation:

- Finance uses `FeesFinanceService` audience methods and payment-intent methods.
- Complaints uses `ComplaintsService` for categories, creation, owner list, and owner detail.
- Notifications uses `NotificationQueryService`; read mutations update only rows owned by the authenticated user and school.
- Academic, homework, material, activity, event, and wallet responses use narrow Prisma projections bounded by the resolved student and enrollment context.

Student homework mutations and child-resource reads are also exposed through the same
self-service boundary:

- `POST /students/me/homework/:homeworkId/submit` delegates to `HomeworkSubmissionService`.
- `GET /students/me/homework/submissions/:submissionId` resolves the authenticated Student
  and returns only a submission whose `studentId` and `schoolId` match that context.
- Submission creation retains the existing unique `(homeworkId, studentId)` constraint and
  class/school validation; the self-service controller does not duplicate those rules.

## Finance HTTP ownership (M3.1)

The canonical Student finance HTTP surface is owned by `StudentSelfController` under
`/students/me/finance/*`. It resolves the authenticated Student and adapts query and
response envelopes only. Finance rules remain in `FeesFinanceService` and the existing
Finance modules; no finance calculation was duplicated in the Student module.

The old `/students/finance/payment-intents*` endpoints remain only as compatibility
routes because the backend integration suite still exercises them. They delegate to the
same finance application methods and are marked in the controller as compatibility
surface. No duplicate canonical `/students/me/finance/*` path is registered.

The Student self-service module is registered before the generic Students module so
`GET /students/me` cannot be interpreted as `GET /students/:id`.

## Academic context

`StudentAcademicYears` is the source for the selected/current year, grade, class, and placement status. A requested year or term is validated against the school and the student’s enrollment. Current summary fields on `Students` are not used to authorize historical self-service reads.

## Response contract

New list routes use:

```json
{
  "data": [],
  "meta": { "page": 1, "limit": 20, "total": 0, "totalPages": 0 }
}
```

Single resources use `{ "data": ... }`. Finance endpoints that already return a domain pagination shape retain that internal shape until a mobile client adopts the new route; no legacy endpoint was globally wrapped.

The verified canonical Finance list routes return `{ data, meta }`, with `balance` as an
explicit additional field on the ledger response. Complaint category lookup is an
intentional raw array because it is a small lookup contract; complaint lists use
`{ data, meta }`, while complaint create/detail retain the existing domain detail shape.

## M3.2 ownership proof

An isolated development run authenticated three real Student accounts: two in one school
and one in another. Payment-intent creation and read succeeded only for the owner;
same-school foreign reads/confirmation returned `403`, cross-school access returned
`404`, and a foreign invoice target was rejected. Repeating the same create request with
the same idempotency key returned the same intent. Homework submission and owner read
succeeded; same-school and cross-school foreign submission reads returned `404`, duplicate
submission returned `409`, and cross-school homework submission was rejected. Compatibility
payment-intent routes produced the same ownership results because they delegate to the same
Finance service. All fixture records were removed after the run.
