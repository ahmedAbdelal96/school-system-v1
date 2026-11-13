# Partner Settlement Self-Service

## Available flow

Finance or authorized operators calculate, review, approve, and reconcile
settlements. A Partner account can only read its own settlement list and
details through:

- `GET /partners/me/settlements`
- `GET /partners/me/settlements/:settlementId`

The server resolves the Partner and applies both school and Partner ownership
predicates. Client-supplied Partner IDs are not accepted.

## Explicit boundary

Partner self-service cannot calculate, approve, pay, reverse, or post a
settlement. Payment is an operator-only mutation. After an authorized school
operator pays an approved `SCHOOL_TO_PARTNER` settlement, the Partner read
endpoints expose the resulting `PAID` status and payment reference; they do not
expose journal mutation controls.

## Data shown

The Partner receives settlement status, period, totals, currency, and own line
references needed for reconciliation. Internal management notes and unrelated
partners' data are excluded.
