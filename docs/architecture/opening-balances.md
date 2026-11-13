# Opening balances

Opening balances are posted as immutable `LedgerJournal` rows with source type
`OpeningBalance`; they are never stored as mutable account totals. The journal
date must fall inside an open school financial period, use the school accounting
currency, contain at least two active same-school accounts, and balance exactly.

`OPENING_BALANCE_EQUITY` identifies the configured equity account used by the
school's opening-balance policy. The command is idempotent by its business key
and safe under concurrent retries. Corrections require a reversal or correcting
journal; the posted opening journal is not edited or deleted.
