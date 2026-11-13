# Operational Requests

## Scope

Phase M2 adds one operational request experience for three personas:

- Parents submit child absence and early-leave requests.
- Staff and teachers submit leave or general requests.
- Authorized school management reviews, approves, or rejects requests.

The backend remains the source of truth. The frontend only presents the permitted actions and current state.

## Request lifecycle

Requests start as `PENDING` and may end as `APPROVED`, `REJECTED`, or `CANCELLED`. Only the requester can cancel a pending request, and management cannot approve or reject a request after another terminal transition has won the race.

Parent absence requests require a linked child, an active academic year, and an enrollment for that child in that year. Early-leave requests additionally require a valid requested time. Staff requests require a school-scoped Staff or Teacher identity.

## Product behavior

- Date ranges are validated against the active academic year.
- Duplicate pending/approved semantic requests are rejected.
- Request creation supports idempotency keys for safe retries.
- Attachments are optional and must already belong to the same school and uploader.
- Management comments are required for rejection.
- No request automatically mutates attendance, dismissal, payroll, or leave balances; those integrations remain explicit future workflows.

## Frontend entry points

- `/admin/requests` — management queue.
- `/parent/requests` — parent request history and creation.
- `/teacher/requests` — teacher request history and creation.
- `/staff/requests` — staff request history and creation.

The UI supports Arabic and English through the existing `next-intl` message loading path and uses the shared date/time controls.

