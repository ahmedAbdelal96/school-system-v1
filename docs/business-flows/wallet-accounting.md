# Wallet Accounting

Wallet balance mutations remain owned by the Wallet domain. When full accounting is enabled, the wallet ledger boundary must post the corresponding liability/clearing entry through `LedgerService` in the same transaction as the wallet transaction.

Wallet currency is resolved from school settings and persisted on every wallet transaction. A client-provided currency is an assertion only and must match the server-owned school currency.

Refunds and reversals create compensating entries; they do not rewrite the original transaction. The existing wallet concurrency proof remains the evidence for balance serialization.
