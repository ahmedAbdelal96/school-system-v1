# Partner Self-Service API Architecture

## Design decision

Partner self-service is an adapter over the existing
`PartnerManagementService`. `PartnerSelfService` owns self-scope resolution,
read projections, pagination, and the self API boundary. It does not duplicate
redemption rules, idempotency, offer-limit locking, history, or outbox logic.

Both services are registered in the existing
`PartnerManagementModule`; no competing Partner module was introduced.

## Identity resolution

Every self request uses the authenticated user and resolved school context:

1. Reject a missing or mismatched school context.
2. Find active `Partners` rows matching both `userId` and `schoolId`.
3. Reject no match with `403`.
4. Reject more than one match with `409` because the account is ambiguous.
5. Use the resulting Partner ID for every subsequent query.

The client-provided request body may contain an offer or subject identifier,
but never a Partner or school selector. The shared redemption service receives
the resolved Partner ID as an expected-owner guard.

## Provisioning

Authorized school management can provision an account with
`POST /partners/:id/account`. The command validates that the user is a
same-school user with the `Partner` role, rejects conflicting links, makes the
Partner persona primary, updates the Partner link, writes business history,
and records an audit event in one transaction.

## Read contracts

Self projections deliberately return only Partner-owned data. Redemption
records expose subject identifiers and offer context, not an unrestricted
nested student or parent record. Settlement projections expose the Partner's
own lines and amounts without management-only actions.

List endpoints use bounded `page` and `limit` values and support only
server-defined filters. Detail endpoints repeat the ownership predicate so a
foreign ID is not disclosed.

## Mutation and concurrency boundary

Validation is side-effect free. Confirmation delegates to the existing
transactional Partner Management redemption path, which checks status,
eligibility, idempotency, usage limits, and the offer row lock before writing
redemption, history, and outbox data. A concurrent last-use race therefore
produces one success and one conflict.

Settlement reads do not create or pay settlements. The existing Finance
boundary remains fail-closed for payment until Ledger mapping is available.
