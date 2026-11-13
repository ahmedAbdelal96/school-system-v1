# Currency Ownership & Activation Decision

The school currency is authoritative for new finance records and ledger postings. `SchoolSettings.currency` is the active operational value; legacy `Schools.currency` is reconciled by the school setup service when settings are changed.

Currency becomes effectively locked after financial activity. Existing rows without a currency snapshot are not silently assigned a value because the historical source may be ambiguous. Readiness reports those gaps and requires an approved, auditable backfill plan.

Every new invoice, payment, allocation, adjustment, reversal, wallet transaction, and journal stores or derives the server-owned currency.
