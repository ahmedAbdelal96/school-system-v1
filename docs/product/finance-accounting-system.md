# Finance and accounting system

The finance system has one school-scoped accounting boundary. Billing and
collection remain available in `BillingOnly`; `FullAccounting` requires a valid
school currency, active account mappings, an open period, balanced journals, and
no critical readiness findings.

Student billing, wallets, and partner settlements continue to use the shared
Ledger posting boundary. Historical billing records are not silently converted
into accounting history. Reconciliation and Finance Health identify records that
need deterministic resolution before full accounting is enabled.
