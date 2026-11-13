# Opening-balance posting

1. An authorized finance administrator configures the school's currency, open
   period, and `OPENING_BALANCE_EQUITY` mapping.
2. The administrator enters balanced debit and credit lines.
3. The server validates school ownership, active accounts, currency, period,
   balance, and idempotency before creating one immutable journal.
4. A retry returns the original journal. A correction uses a reversal/correcting
   entry.
