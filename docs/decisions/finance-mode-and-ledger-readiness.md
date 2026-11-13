# Finance mode and ledger readiness

Status: discovery decision record. No production behavior changed.

| Mode | Meaning | Fit today |
|---|---|---|
| Billing only | Receivables/collection are authoritative; GL optional | Matches current behavior |
| Full accounting | Required accounts and balanced journals are prerequisites | Not true today |
| Explicit school mode | Each school is Billing Only or Full Accounting | Recommended transition |

The first implementation slice adopts the explicit-school-mode model with `SchoolSettings.financeMode`. Existing and newly created schools default to `BillingOnly`, preserving current development behavior. In `BillingOnly`, billing remains authoritative and skipped ledger posting is visible through server warnings. In `FullAccounting`, fee ledger posting is fail-closed: missing accounts, unsupported payment methods, missing original journals for reversals, or journal failures abort the surrounding transaction.

Do not call a school full accounting until its accounts and posting rules are configured.

Before enabling Full Accounting: seed/validate accounts; settle currency; persist historical currency where required; add open/closed periods; add invoice-generation idempotency; prove payment allocation concurrency; define approval/audit policy; classify existing records without journals; and make required posting failure closed.

Phase 9B.2 closes the wallet transaction boundary for manual top-up, deduction, and refund. Gateway funding and cafeteria-specific flows remain separate review boundaries before enabling FullAccounting for every wallet integration.

## Phase M5 decision: partner settlement payment

M5 adds one narrow, explicit Ledger mapping for operator-paid partner
settlements. It supports only `SCHOOL_TO_PARTNER`, posting a debit to a
school-configured partner payable liability account and a credit to a
school-configured payment account. The settlement currency must match the
school currency, and both accounts must be active, same-school, and of the
expected accounting types.

Payment is atomic with the balanced journal, settlement status transition,
audit log, Partner history event, and outbox event. The settlement row is
locked with PostgreSQL `FOR UPDATE`; retries with the same reference are
idempotent, while a different reference or an incomplete prior state is
rejected. `PARTNER_TO_SCHOOL` remains fail-closed because no receivable mapping
was approved. Partner self-service remains read-only.

This decision does not make the wider Finance module FullAccounting-ready. A
formal financial-period gate, general chart-of-accounts setup, reversal
workflow, and broader finance reconciliation remain separate work.

## Phase F1 decision update

Financial periods, account mappings, manual journals, settlement reversal, and readiness checks are now implemented. Full accounting remains blocked by unresolved historical currency gaps, reconciliation exceptions, or missing opening-balance/equity policy; the system does not auto-enable or silently backfill these items.
