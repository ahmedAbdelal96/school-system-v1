# Partner Settlement Payment Authorization

## Route policy

`POST /partner-settlements/:id/pay` uses the existing management controller and
requires:

- authenticated user;
- school scope matching the settlement school;
- `partners:settlements:pay` permission;
- an operator/Finance role allowed by the existing Partner Management auth
  boundary.

The route is not exposed on `/partners/me/*`, and no Partner self permission
grants payment capability.

## Ownership rules

The server queries the settlement by both `id` and authenticated `schoolId`.
The settlement's own `partnerId` is authoritative; clients cannot override it
with `partnerId` or `schoolId`. A foreign-school or missing settlement is
rejected without mutation. A settlement in another Partner's scope cannot be
paid by changing request fields.

## Fail-closed rules

Payment is rejected when:

- the settlement is not approved;
- the direction has no approved accounting mapping;
- the amount is zero, negative, or has unsupported precision;
- currency is missing, invalid, or differs from the school currency;
- either mapping is missing, inactive, cross-school, or has an invalid account
  type/normal balance;
- the journal is missing, unbalanced, duplicated, or not posted.

The domain error for missing or invalid mapping is
`PARTNER_SETTLEMENT_LEDGER_NOT_CONFIGURED`.

## Audit and isolation

Successful payment records the actor, school, Partner, settlement, payment
reference, journal ID, amount, currency, and timestamp in Partner history,
AuditLogs, and the transactional outbox. The PostgreSQL integration proof
covers foreign-school rejection, same-settlement concurrent payment, one
paid transition, and one journal.
