# Opening Balance Workspace

The admin route is `/admin/fees-finance/accounting/opening-balances`. It uses the existing `POST /ledger/opening-balances` contract. An administrator chooses an accounting date, sees the resolved accounting currency, adds active school-owned accounts, selects debit/credit, and reviews running totals and difference before posting.

The client blocks incomplete, zero, duplicate-account, and unbalanced drafts. The server remains authoritative for FullAccounting mode, mappings, financial periods, account ownership, currency, and idempotent retry. A successful response shows journal number, currency, date, and total.
