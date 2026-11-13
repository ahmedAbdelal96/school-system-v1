# Currency Activation and Locking

## Business rule

A school may change its configured currency until the first committed financial activity exists. After the first invoice, payment, wallet transaction, or ledger journal, the school currency is locked permanently for the life of that financial data.

Changing to the same normalized currency remains idempotent and is allowed; changing to a different currency returns a conflict from the backend.

## Activation detection

The lock is derived from the existence of records in the school scope:

- `FeeInvoices`
- `FeePayments`
- `WalletTransactions`
- `LedgerJournal`

No duplicated `currencyLockedAt` field was added. The existing financial records are the source of truth, so the lock cannot drift from activity. The resolver is implemented in [`school-currency.ts`](../../nestjs-school-api-v1/src/common/finance/school-currency.ts).

## Enforcement

The authoritative checks run in the transaction that updates school currency through both school administration and guided school setup. Tenant scope is always the target school ID, and existing permission guards remain unchanged. Financial commands continue to resolve currency from `SchoolSettings`; they do not depend on the UI lock.

## User experience

Before activation, currency is editable in school setup and school administration. After activation, the API reports `currencyLocked: true`, the UI disables the field, and explains that financial activation locked the currency. The server still rejects forged or stale client requests.

## Data and future work

No historical data is rewritten and no migration is required for the derived lock. Multi-currency, conversion, exchange rates, and changing currency after activation are intentionally unsupported. A future phase may add an explicit activation timestamp only if reporting or audit requirements make the derived query insufficient.

