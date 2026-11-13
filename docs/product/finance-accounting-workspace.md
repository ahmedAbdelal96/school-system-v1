# Finance Accounting Workspace

The administrative workspace is intentionally operational rather than a second finance system.

It exposes:

1. readiness, mode, currency, open periods, and reconciliation warnings;
2. a school chart-of-accounts view and safe default seeding;
3. period creation, close, and controlled reopen;
4. account mappings for billing, wallet, and partner flows.

The interface uses the existing finance API client, design system, permissions, Arabic/English message loading, and responsive card layout. It does not expose raw IDs as user input or allow a client to choose a currency for a posting.

The existing fees, payments, adjustments, day-close, ledger, and reports routes remain the operational entry points for their domains.
