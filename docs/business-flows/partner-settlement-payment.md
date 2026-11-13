# Partner Settlement Payment Flow

## Authorized flow

```text
Finance/authorized operator
  -> school-scoped payment endpoint
  -> lock settlement row
  -> re-read status and ownership
  -> validate APPROVED + SCHOOL_TO_PARTNER + amount + currency
  -> resolve explicit payable and payment accounts
  -> create balanced Ledger journal and postings
  -> mark settlement PAID
  -> write Partner history, AuditLog, and transactional outbox event
  -> commit and return settlement with ledgerJournalId
```

The endpoint remains:

`POST /api/v1/partner-settlements/:id/pay`

with the existing `partners:settlements:pay` permission and school scope.
The request accepts only a payment reference for the external operational
reference. School and Partner ownership come from the authenticated school
context and settlement row.

## Eligibility

The settlement must exist in the current school, be owned by the intended
Partner, be `APPROVED`, have a positive two-decimal amount, have a supported
historical currency, and have explicit valid Ledger account mapping. `PAID`,
`CANCELLED`, `REVERSED`, pending, calculated, and unsupported-direction
settlements are rejected.

## Atomicity and retry

The payment uses one Prisma transaction. PostgreSQL `FOR UPDATE` locks the
settlement before state and mapping validation. Journal creation, settlement
update, history, audit, and outbox creation are all in that transaction. Any
failure rolls back the journal and settlement state together.

The settlement ID is the stable financial idempotency identity. A retry with
the same stored payment reference returns the existing paid settlement and
journal. A different reference after payment is rejected; no second journal is
created.

## Partner and self-service boundary

Partner accounts cannot call the payment operation. They can continue using
`GET /partners/me/settlements` and the detail route; after a successful
operator payment those reads show `PAID`, the stored amount/currency, and the
server payment date.

## Reversal boundary

M5 does not add settlement reversal. The journal is immutable and contains a
stable source reference for a future reversal workflow. Paid settlement
reversal remains a separate Finance decision and must create an inverse journal
without deleting the original.

## Phase F1 update

Paid settlement reversal is now implemented as an explicit command. It requires a reason, creates an inverse journal, marks the settlement `REVERSED`, reopens the obligation, and preserves the original journal. F1 also verifies distinct `PARTNER_TO_SCHOOL` mappings: debit the configured receipt/payment account and credit partner receivable.
