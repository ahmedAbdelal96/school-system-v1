# Partner Finance Payment — Current-State Audit

**Audit date:** 2026-09-27  
**Scope:** Backend Partner Management, Prisma schema/migrations, Ledger integration, Frontend settlement UI, tests, existing browser evidence, and the local development database.  
**Mode:** Development-only contract alignment and authenticated browser verification. No Backend financial behavior, schema, migration, seed, or production data was changed.

## 1. Final classification

**Status: CLOSED.**

The Backend payment path is implemented and has a real PostgreSQL integration
proof. It supports both payable directions, balanced Ledger posting,
school-scoped authorization, settlement-row locking, retry behavior, audit,
history, outbox, and paid-settlement reversal.

The Frontend contract is now aligned with the Backend: reversal collects a
validated reason, the action is available only for `PAID` settlements, all
Backend settlement/obligation statuses are modeled, and the payment response's
Ledger reference is displayed. An authenticated browser proof was completed
with isolated development fixtures for both payable directions, including
payment and paid-settlement reversal.

This is not the old “payment always returns 409 because Ledger is missing”
state. That conclusion belongs to the superseded pre-F1 implementation and is
not consistent with the current service or integration test.

## 2. Evidence reviewed

Confirmed source of truth:

- `nestjs-school-api-v1/src/modules/engagement/partner-management/partner-management.controller.ts`
- `nestjs-school-api-v1/src/modules/engagement/partner-management/partner-management.service.ts`
- `nestjs-school-api-v1/src/modules/engagement/partner-management/dto/partner-management.dto.ts`
- `nestjs-school-api-v1/src/modules/operations/ledger/ledger.service.ts`
- `nestjs-school-api-v1/prisma/schema.prisma`
- `nestjs-school-api-v1/test/integration/partner-settlement-payment.integration.spec.ts`
- `nestjs-school-api-v1/test/integration/partner-management-concurrency.integration.spec.ts`
- `school-dashboard/src/features/partner-management/components/SettlementDetailsView.tsx`
- `school-dashboard/src/features/partner-management/hooks/use-partner-management.ts`
- `school-dashboard/src/features/partner-management/api/partner-management-api.ts`
- `school-dashboard/src/features/partner-management/types/partner-management.ts`

Supporting evidence and documentation:

- `docs/testing/partner-settlement-payment-verification.md`
- `docs/security/partner-settlement-payment-authorization.md`
- `docs/architecture/partner-settlement-ledger-posting.md`
- `docs/business-flows/partner-settlement-payment.md`
- existing Partner browser evidence under `docs/audits/evidence/partner-management/`

The older version of this audit was found to be stale: it described a
fail-closed payment endpoint, while the current service contains the Ledger
posting transaction and the current integration proof covers payment and
reversal.

## 3. Complete financial flow

```text
Offer financial direction
  -> confirmed OfferRedemption
  -> PartnerFinancialObligation (unless direction = NONE)
  -> PartnerSettlement + PartnerSettlementLines
  -> settlement approval
  -> locked payment transaction
  -> balanced LedgerJournal + LedgerPosting rows
  -> settlement PAID + history/audit/outbox
  -> optional paid-settlement reversal
  -> inverse Ledger journal + settlement REVERSED + obligations reopened
```

### Redemption → obligation

`redeem()` locks the offer inside a transaction, checks idempotency and
redemption limits, creates the school-scoped redemption, and creates a
`PartnerFinancialObligations` row for `SCHOOL_TO_PARTNER` or
`PARTNER_TO_SCHOOL`. `NONE` intentionally creates no financial obligation.
The obligation stores amount, school currency, direction, and a calculation
snapshot. Redemption reversal changes an open obligation to `REVERSED`.

### Obligation → settlement

`calculateSettlement()` selects only open obligations for the authenticated
school, partner, direction, and inclusive date range. It creates the settlement
and immutable lines in one transaction, then marks the selected obligations
`SETTLED`. The unique period constraint and unique obligation-line constraint
prevent duplicate settlement inclusion.

`SETTLED` currently means included in a settlement; it is not the same as cash
paid. Reversal of a paid settlement reopens those obligations.

### Approval → payment

`POST /api/v1/partner-settlements/:id/approve` accepts only calculated or
pending-approval settlements and sets `APPROVED`.

`POST /api/v1/partner-settlements/:id/pay` then requires `APPROVED`, a positive
amount with at most two decimals, a supported direction, and currency matching
the server-resolved school currency.

## 4. Direction behavior

| Direction | Redemption obligation | Settlement calculation | Payment posting | Current mapping |
|---|---:|---:|---:|---|
| `SCHOOL_TO_PARTNER` | Yes | Yes | Yes | `PARTNER_PAYABLE` + `PARTNER_PAYMENT`, with legacy `SchoolSettings` code fallback |
| `PARTNER_TO_SCHOOL` | Yes | Yes | Yes | `PARTNER_RECEIVABLE` + `PARTNER_SETTLEMENT_RECEIPT` |
| `NONE` | No | Not applicable | Rejected as non-payable | Not applicable |

For `SCHOOL_TO_PARTNER`, payment debits a credit-normal liability and credits
an asset/clearing payment account. For `PARTNER_TO_SCHOOL`, payment debits the
asset/clearing receipt account and credits a debit-normal receivable.

The account lookup is school-scoped and validates account type, normal balance,
active state, and distinct account IDs. No client-provided account, partner,
school, or currency is trusted.

## 5. Payment endpoint, idempotency, and concurrency

The controller requires authentication, `partners:settlements:pay`, and
`requireSchoolAccess: true`. The service first locks the settlement row with
PostgreSQL `SELECT ... FOR UPDATE`, scoped by settlement ID and school ID,
then re-reads the row and its lines.

Payment creates the Ledger journal, validates that it is posted, balanced, in
the expected currency and school, and contains exactly one debit and one
credit. The journal uses:

- `sourceType = PartnerSettlement`;
- `sourceId = settlement.id`;
- `sourceEventType = PAID`;
- stable `sourceIdempotencyKey = partner-settlement-payment:<settlementId>`.

The state update is conditional on `APPROVED` and occurs in the same
transaction as the journal, history, audit log, and outbox event. A retry with
the same payment reference returns the existing journal; a different reference
is rejected and cannot create a second journal. Two concurrent requests are
serialized by the row lock.

This is domain-level idempotency keyed by settlement ID; the payment DTO does
not expose a separate client idempotency key.

## 6. Reversal and adjustment behavior

`POST /api/v1/partner-settlements/:id/reverse` requires
`SettlementReversalDto.reason` (3–1000 characters). It locks the settlement,
requires `PAID`, finds the original `PAID` journal, creates an inverse journal
through `LedgerService.reverseJournal`, marks the settlement `REVERSED`,
reopens the linked obligations, and writes history, audit, and outbox records
in the same transaction. The original journal is preserved. Repeating an
already completed reversal returns the existing reversal journal after
verifying it exists.

There is no separate Partner settlement adjustment model or endpoint. Corrections
currently use the explicit reversal boundary; any future partial adjustment
needs a product/accounting decision and must not mutate posted lines.

## 7. Frontend contract findings

Confirmed working pieces:

- The UI calls the canonical pay endpoint with `paymentReference`.
- It invalidates settlement list/detail queries after successful mutations.
- It displays a localized server error and does not claim payment success after
  a failed request.
- Permission checks hide settlement actions when the capability is absent.

Resolved contract gaps:

1. `SettlementReversalDto.reason` is now collected in a required modal field
   and sent to the canonical reverse endpoint.
2. The reverse action is now rendered only for `PAID` settlements.
3. The frontend models the Backend's complete settlement and obligation status
   sets, including `OPEN`, `REJECTED`, `DISPUTED`, and `CANCELLED`.
4. The payment response's `ledgerJournalId` is modeled and shown as an
   accounting trace reference.

These are frontend contract/UX issues, not reasons to weaken the Backend
validation.

## 8. Database and schema findings

The schema contains:

- `PartnerFinancialObligations` with school, partner, direction, status,
  amount, currency, and calculation snapshot;
- `PartnerSettlements` with school, partner, period, direction, status,
  currency, approval/payment actors and timestamps, reference, and failure
  reason;
- `PartnerSettlementLines` with unique settlement/obligation inclusion;
- school-scoped `FinanceAccountMappings`;
- school-scoped `LedgerJournal` and `LedgerPosting` with source-event and
  reversal support.

There is no direct `ledgerJournalId` foreign key on `PartnerSettlements`.
Traceability is intentionally through the unique Ledger source tuple and the
settlement ID in posting `dimensionMeta`. This is workable and is covered by
the current payment proof, but a direct relation or a dedicated payment record
would improve reporting and contract clarity in a future phase.

## 9. Tenant and authorization assessment

The management routes consistently use `@CurrentSchool()` and
`requireSchoolAccess`. Payment and reversal query by both resource ID and
authenticated school. Account mappings, Ledger accounts, journals, postings,
obligations, and settlement lines are rechecked in the school transaction.

The integration proof includes foreign-school rejection without mutation. The
Partner self-service boundary exposes settlement reads only; it does not expose
payment or reversal permissions.

## 10. Automated test evidence

Executed during this audit:

```text
npx jest --config=jest.config.ts --runInBand \
  src/modules/engagement/partner-management/partner-management.service.spec.ts \
  src/modules/engagement/partner-management/partner-settlement-payment.authorization.spec.ts
PASS — 2 suites, 4 tests
```

The development-gated PostgreSQL proof was also run with its explicit opt-in
flag after the test's own identity guard verified the local development
database:

```text
PASS — 1 suite, 6 tests
  - balanced payable posting
  - same-reference idempotency and different-reference conflict
  - invalid configuration rejection
  - foreign-school rejection without mutation
  - concurrent payment serialization
  - Partner-to-School posting and reversal
```

The source-reviewed PostgreSQL proof at
`test/integration/partner-settlement-payment.integration.spec.ts` contains
six scenarios: successful payable posting, same-reference idempotency and
different-reference conflict, fail-closed invalid configuration, foreign-school
rejection, concurrent payment serialization, and Partner-to-School posting
with reversal. The existing verification document says “five scenarios”; that
count is stale relative to the current test file and should not be treated as
the exact current count.

The proof is development-gated and checks localhost,
`smart_school_system`, PostgreSQL 5432, and `NODE_ENV=development`. It uses
isolated marker fixtures and cleanup. It passed in this phase.

## 11. Development database snapshot

Development identity check:

```text
database: smart_school_system
host: ::1 (localhost)
port: 5432
```

The isolated browser fixture was created only after verifying
`NODE_ENV=development`, localhost, and `smart_school_system`. It was removed
after verification. Final cleanup counts for the marker were:

```text
users=0, students=0, partners=0, offers=0, redemptions=0,
obligations=0, settlements=0, settlementLines=0, ledgerAccounts=0,
ledgerJournals=0, ledgerPostings=0, financeAccountMappings=0, outbox=0
```

## 12. Frontend contract alignment and browser closure

Changed Frontend files:

- `school-dashboard/src/features/partner-management/types/partner-management.ts`
- `school-dashboard/src/features/partner-management/api/partner-management-api.ts`
- `school-dashboard/src/features/partner-management/hooks/use-partner-management.ts`
- `school-dashboard/src/features/partner-management/components/SettlementStatusBadge.tsx`
- `school-dashboard/src/features/partner-management/components/SettlementDetailsView.tsx`

Authenticated browser verification used a fresh QA manager session and isolated
marker fixtures. The Arabic RTL flow verified, for both
`PARTNER_TO_SCHOOL` and `SCHOOL_TO_PARTNER`:

1. approved settlement details loaded;
2. payment confirmation accepted a payment reference;
3. the settlement changed to `PAID` and displayed `ledgerJournalId`;
4. reversal required a reason and succeeded;
5. the settlement changed to `REVERSED` and the UI showed a success toast.

The database proof matched the UI: each direction produced one balanced
`PAID` journal and one balanced `REVERSED` journal, and both obligations were
reopened to `OPEN`. The English route was also opened and visually verified in
LTR mode; the rendered page had no horizontal overflow at the available
1280px browser width. Screenshots were captured for approved, paid, and
reversed states during the run.

No Backend source change was required in this phase. The existing Backend
contract remains authoritative.

## 13. Files changed

Backend production code, schema, migrations, seeds, and tests changed:
**NONE**.

Temporary development QA records were created and then removed; no production
or seeded development record was retained.

Required audit document updated:

- `docs/audits/partner-finance-payment-current-state-audit.md`

Final automated verification:

- Frontend TypeScript: PASS
- Frontend focused lint: PASS
- Frontend full lint: PASS, 0 errors and 27 pre-existing warnings
- Frontend i18n check: PASS
- Frontend navigation check: PASS
- Frontend production build: PASS
- Backend dev compilation: PASS
- Backend focused unit tests: PASS, 2 suites / 4 tests
- Backend PostgreSQL payment proof: PASS, 6 tests

The only non-blocking output was the repository's existing baseline-browser-
mapping update notice and the pre-existing ts-jest configuration warning.
