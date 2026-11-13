# Currency Ownership and Resolution

## Decision

`SchoolSettings.currency` is the authoritative operating currency for a school. It is a normalized, supported ISO-style code (`AED`, `EGP`, `EUR`, `GBP`, `SAR`, or `USD`). `Schools.currency` is retained only as a compatibility snapshot and is synchronized when school settings are written; financial operations must resolve from `SchoolSettings`.

## Runtime rule

Financial commands resolve the school currency on the server and reject a supplied currency that is missing, unsupported, or different. Client currency fields are compatibility inputs only; clients must not choose the accounting currency. Wallet transactions, wallet funding intents, fee structures, and ledger journals/postings use the resolved school currency.

The shared resolver is [`school-currency.ts`](../../nestjs-school-api-v1/src/common/finance/school-currency.ts). It is used inside wallet transactions and wallet funding creation paths, preserving the existing wallet row-lock and transaction boundary.

## Data and historical records

Existing financial rows are not rewritten automatically. Their stored currency is a historical snapshot and must remain unchanged. Before production rollout, schools whose `SchoolSettings.currency` differs from existing financial rows require an explicit reconciliation decision and operator review.

Currency can be changed only before financial activation. See [currency activation and locking](currency-activation-and-locking.md).

## Frontend

School setup may configure the currency. Financial screens display the currency returned by the API and do not send hardcoded currency codes for wallet funding. Conversion, multi-currency accounting, and cafeteria currency behavior are outside this phase.

See [currency display and reporting](currency-display-and-reporting.md) for the response and formatter contract.
