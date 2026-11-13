# Phase 9C — Currency ownership audit

Status: **Discovery complete. No production code, schema, migration, or database data was changed.**

This report is based on the current Prisma schema, applied development database, backend services/DTOs, frontend forms and displays, and existing finance documentation. Findings marked **Confirmed** were observed directly. Items under recommendations are proposed follow-up work.

## Executive summary

Currency ownership is **not currently correct**. The intended business rule is one currency per school, but the implementation has two school-level currency fields and several domain-level defaults or user inputs that can diverge from either one.

The most important confirmed risks are:

1. `Schools.currency` and `SchoolSettings.currency` are both present and are not synchronized. In the development database all three active schools have `Schools.currency = EGP` and `SchoolSettings.currency = SAR`.
2. Fee structures accept a client-provided currency and default to `SAR`; the development fee structures currently contain `EGP`. There is no server-side comparison with the school currency.
3. Fee invoices do not store a currency snapshot, while the invoice ledger postings are hardcoded to `EGP`. Historical invoices therefore have no explicit currency contract and ledger currency can disagree with school settings.
4. Ledger creation accepts an optional currency and defaults to `EGP`; it does not resolve or validate the school currency.
5. Wallet and wallet-funding code uses `EGP` defaults/hardcoding. Wallet transactions have a currency snapshot, but the snapshot is not resolved from school settings.
6. Cafeteria item prices have a per-item currency with a `SAR` database default, and the frontend falls back to `EGP`. This is a second financial currency source for a domain that should use school currency.
7. The applied development database does not contain the wallet-funding tables present in the current Prisma schema (`walletTopUpIntents` and `walletGatewayTransactions`), so that runtime path could not be verified locally.

Recommended next step: implement a focused currency ownership enforcement phase before adding more accounting behavior. Do not add multi-currency support.

## Target architecture

```text
SchoolSettings.currency
        |
        +--> fee structures and billing operations
        +--> invoices, payments, adjustments, waivers, refunds
        +--> wallets and wallet funding
        +--> cafeteria prices and orders
        +--> ledger journals and postings
        +--> financial reports
                |
                +--> historical records keep an immutable currency snapshot
```

`Schools.currency` is currently a competing source. The product decision still required is whether to migrate all reads/writes to `SchoolSettings.currency` and retain `Schools.currency` only as a compatibility field, or make the school record the master and remove the settings duplicate. The current Phase 9C brief identifies School Settings as the intended master; this report follows that target.

## Current sources and data model

| Model/field | Current role | Classification | Confirmed issue |
|---|---|---|---|
| `SchoolSettings.currency` | School configuration | Intended master | Defaults to `SAR`; not synchronized with `Schools.currency`. |
| `Schools.currency` | School API and super-admin form | Duplicate master | Defaults to `SAR`; school creation can receive a different value without copying it to settings. |
| `FeeStructures.currency` | Fee policy row | Dangerous duplicate/current policy value | Client DTO accepts it; service defaults to `SAR`; no school-currency validation. |
| `FeeInvoices` | Invoice totals and lifecycle | Missing historical snapshot | No `currency` column in Prisma or applied DB. |
| `FeePayments`, installments, allocations, adjustments, waivers, reversals | Amount records tied to invoice | Historical currency inherited implicitly | No currency field; safe only if parent invoice currency is immutable and available. |
| `StudentFees.currency` | Legacy fee record | Historical/legacy snapshot | Defaults to `SAR`; no enforcement observed. |
| `WalletTransactions.currency` | Wallet operation snapshot | Intended historical snapshot | Defaults to `EGP`; WalletService writes `EGP` directly rather than resolving school settings. |
| `WalletTopUpIntents.currency` | Funding intent snapshot | Intended historical snapshot | DTO accepts user currency and defaults to `EGP`; table is absent from the applied development DB. |
| `WalletGatewayTransactions.currency` | Gateway transaction snapshot | Intended historical snapshot | Defaults to `EGP`; table is absent from the applied development DB. |
| `LedgerJournal.currency` | Journal snapshot | Intended historical snapshot | Defaults to `EGP`; service accepts caller currency and hardcodes `EGP` in finance callers. |
| `LedgerPosting.currency` | Posting snapshot | Intended historical snapshot | Defaults to `EGP`; copied from journal input without school validation. |
| `CafeteriaItems.currency` | Item price currency | Dangerous duplicate/current policy value | Per-item currency can diverge from the school; defaults to `SAR`. |

The presence of a currency column on a transaction is not multi-currency by itself. It is useful as an immutable snapshot after the school currency is resolved and validated at transaction creation time.

## Confirmed database evidence

### Applied development database identity

- Environment: development.
- Host: `localhost`.
- Database: `smart_school_system`.
- Schema: `public`.

### School/settings mismatch

All three non-deleted development schools are inconsistent:

| School | `Schools.currency` | `SchoolSettings.currency` |
|---|---:|---:|
| Al Mostaqbal National School - Giza | EGP | SAR |
| Mediterranean International School - Alexandria | EGP | SAR |
| Nile Buds Nursery - Cairo | EGP | SAR |

### Existing currency groups

- `FeeStructures`: 15 rows, all `EGP`.
- `CafeteriaItems`: 0 rows.
- `WalletTransactions`: 0 rows.
- `StudentFees`: 0 rows.
- `LedgerJournal`: 0 rows.
- `LedgerPosting`: 0 rows.

The applied database contains currency columns on `cafeteriaItems`, `fee_structures`, `ledger_journals`, `ledger_postings`, `school_settings`, `schools`, `studentFees`, and `walletTransactions`. It does not contain the current Prisma tables `walletTopUpIntents` or `walletGatewayTransactions`; these paths remain unverified at runtime and indicate schema/migration drift outside this audit’s scope.

## Backend audit

### School settings and school management

- Prisma has both `Schools.currency` and `SchoolSettings.currency`.
- `SchoolsService.create` creates the school using the DTO, then upserts settings without copying the DTO currency. The two values can diverge immediately.
- `SchoolsService.update` updates the school record directly. No synchronized settings update or financial-history policy was found.
- `SchoolSetupService` treats `SchoolSettings.currency` as setup data and accepts it in the setup payload.
- `CreateSchoolDto` accepts any three-character string; it does not enforce an uppercase ISO code or a supported currency allowlist.

### Fees and billing

- `CreateFeeStructureDto.currency` is optional and user-controlled.
- `FeesFinanceService.createStructure` persists `dto.currency || 'SAR'` without loading school settings.
- `FeeInvoices` have no currency field, so issued invoices do not carry an explicit historical currency snapshot.
- Invoice, payment, adjustment, and payment-reversal ledger helpers pass `currency: 'EGP'` directly.
- Payments and adjustments do not accept currency, which is correct only if the invoice/fee currency is authoritative; the current invoice schema cannot express that safely.
- Fee reports and student ledger responses expose amounts but no consistent currency context.

### Wallet and funding

- `WalletService` writes `currency: 'EGP'` for top-ups, deductions, and refunds and falls back to `EGP` when mapping legacy values.
- `CreateWalletTopUpIntentDto` accepts an optional currency. `WalletFundingService` normalizes the client value or uses `EGP`; webhook validation compares the provider value with the intent value, not with school settings.
- Gateway provider input receives the intent currency, so an incorrect intent currency can propagate to the payment provider.
- Wallet transaction currency is a useful snapshot field, but its source is currently a hardcoded/defaulted value rather than the school currency.

### Ledger

- `CreateLedgerJournalInput.currency` is optional.
- `LedgerService` defaults journal and posting currency to `EGP` and copies the caller value to both records.
- Callers in fees and wallet paths explicitly pass `EGP`.
- No invariant was found that compares journal/posting currency with `SchoolSettings.currency` or with the source invoice/wallet transaction.

### Cafeteria and future operational money

- `CafeteriaItems` stores a currency per item and defaults to `SAR`.
- The current schema does not establish that cafeteria prices use the school currency.
- This is currently low data impact because the applied development database has no cafeteria items, but it is a design risk before cafeteria activation.
- Inventory costing is not yet a confirmed financial domain in the current schema and should inherit the same rule when introduced.

## Frontend audit

| Area | Current behavior | Risk |
|---|---|---|
| Super-admin school form | Allows free-text three-character currency; defaults to `SAR`; sends it to school APIs. | Exposes a competing editable source and allows unsupported codes. |
| School setup | Reads/writes settings currency and defaults to `EGP`. | Conflicts with the super-admin school form and current settings default `SAR`. |
| Fees finance | The UI does not visibly select currency for fee structures, but the backend DTO still accepts it. | Hidden backend default can differ from what the administrator expects. |
| Parent wallet top-up | Sends `currency: 'EGP'` and displays EGP. | Works only for EGP schools; does not obtain school currency. |
| Wallet balance | `WalletBalanceCard` hardcodes `EGP`. | Incorrect display for any non-EGP school. |
| Cafeteria | Uses item currency when present and falls back to `EGP`. | Allows mixed display and hides missing/invalid currency data. |
| Shared formatting | `formatCurrency` defaults to `SAR`; finance reports format numbers without a currency code. | Different screens can display the same amount as different currencies or without context. |
| Finance reports | Uses locale number formatting only; no currency returned or displayed in the report context. | Users cannot verify the report’s currency from the UI. |

Arabic/English formatting is present in places through `Intl.NumberFormat`, but currency ownership is not consistently passed into those formatters. RTL/LTR does not change the underlying ownership problem.

## Findings table

| Area | Current behavior | Risk | Recommendation |
|---|---|---|---|
| School currency | Two unsynchronized fields | Critical source-of-truth conflict | Select one master, reconcile existing data, and centralize resolution. |
| Fee structures | User currency and `SAR` fallback | High; policy can be created in another currency | Remove currency input or validate it exactly against school settings. |
| Invoices | No currency snapshot | Critical historical ambiguity | Add immutable invoice currency snapshot before issuing new invoices; define legacy backfill. |
| Payments/adjustments | No own currency | Medium if parent invoice is immutable; high while invoice has none | Resolve from immutable invoice context and reject mismatched sources. |
| Wallet | Transaction snapshot hardcoded to `EGP` | High financial inconsistency | Resolve school currency inside the transaction and write snapshot. |
| Wallet funding | Client currency and gateway currency accepted | Critical payment mismatch risk | Derive from school settings; compare webhook currency to the stored school snapshot. |
| Ledger | Optional caller currency and `EGP` defaults | Critical GL/reporting inconsistency | Ledger service should resolve/validate one currency per school and source. |
| Cafeteria | Per-item currency | Medium future operational risk | Use school currency for all prices/orders; retain snapshots only where needed. |
| Frontend reports | Missing currency context | High user interpretation risk | Return and display the resolved school/report currency. |

## Historical snapshot requirements

The recommended model is not multi-currency:

- School settings define the currency for new operations.
- Issued invoices, wallet transactions, gateway transactions, journals, and postings store the resolved currency snapshot.
- Payments, allocations, adjustments, waivers, and reversals inherit the immutable invoice or source transaction currency and must not accept an independent currency.
- Changing school currency must not rewrite historical snapshots.
- The product must define whether currency changes are blocked once financial records exist, or allowed only for future periods with explicit effective-date rules.

The current `FeeInvoices` schema is the largest missing snapshot. Existing invoices cannot be assumed to have a reliable currency until a data audit chooses a backfill source (current settings, fee structure, or an explicit manual review).

## Recommended implementation plan

### Phase 9C.1 — Currency ownership enforcement

1. Choose the single master field and centralize `resolveSchoolCurrency(schoolId, tx)`.
2. Reconcile or explicitly deprecate the duplicate school field.
3. Validate a normalized supported ISO-4217 allowlist at school setup.
4. Remove client currency from fee structures and wallet funding, or accept it only as a checked assertion.
5. Make ledger, wallet, billing, gateway, and cafeteria writes derive currency server-side.
6. Add cross-school and mismatched-currency tests.

## Phase 9C.1 implementation status

The Phase 9C.1 decision is now `SchoolSettings.currency` as the master. A shared backend resolver validates supported codes and is used by fee structures, wallet mutations, wallet funding, and ledger writes. Wallet row locking and idempotency boundaries were preserved. New financial writes reject a mismatched client currency; existing historical rows were not rewritten.

The development database was verified as local development and up to date. The previously observed school-settings versus legacy-school currency mismatch remains unchanged and requires an explicit reconciliation decision before production rollout.

### Phase 9C.2 — Historical snapshot protection

1. Add currency snapshot to invoices and any required source records.
2. Backfill/classify existing invoice data before enforcing non-null constraints.
3. Make invoice/source currency immutable after issuance.
4. Ensure payment, adjustment, waiver, reversal, journal, and posting records inherit the source snapshot.

### Phase 9C.3 — Reporting and frontend alignment

1. Add currency context to finance API responses and report summaries.
2. Remove hardcoded `EGP`/`SAR` display fallbacks from financial screens.
3. Show the school currency in setup, finance, wallet, cafeteria, and reports without allowing per-transaction selection.
4. Add Arabic/English and RTL/LTR display tests.

### Phase 9C.4 — Development schema/runtime reconciliation

Reconcile the applied development database with the current Prisma wallet-funding schema before claiming runtime coverage for top-up intents and gateway transactions. This should be additive and separately verified; it was not performed in this discovery phase.

## Remaining product decisions

1. When and how should the compatibility `Schools.currency` field be retired?
2. Can a school change currency after invoices, payments, wallets, or ledger entries exist?
3. How should legacy invoices without currency be classified and backfilled?
4. What supported ISO-4217 codes are allowed for this product at launch?
5. Should fee structures retain a redundant snapshot for audit, or inherit the academic-year/school currency without their own field?

## Verification limits

- The original discovery was analysis-only; Phase 9C.1 implementation and verification are documented in [`currency-ownership.md`](../architecture/currency-ownership.md).
- Historical financial data was not rewritten.
- No production database or remote environment was accessed.
