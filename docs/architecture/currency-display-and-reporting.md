# Currency Display and Reporting Alignment

## Purpose

Financial amounts are displayed with the operating currency of the selected school. The server remains the source of truth; the frontend never lets an operator choose a currency for an invoice, payment, wallet, ledger, or report.

## Authoritative source

`SchoolSettings.currency` is resolved by the backend for the school scope. Stored currency snapshots on historical financial records remain unchanged. The activation and lock rules are documented in [currency activation and locking](currency-activation-and-locking.md).

## API contract

Financial responses expose currency context whenever they contain monetary values: invoices and invoice detail, payments and receipts, adjustments, reversals, reallocations, wallet summaries, and finance report metadata. Stored transaction and ledger snapshots remain historical values.

The backend rejects a supplied currency that is missing, unsupported, or different from the school's resolved currency on compatibility inputs. New clients should omit that input.

## Frontend display rules

Shared formatter `school-dashboard/src/lib/utils/currency.ts` formats amounts using the current locale (`ar-EG` or `en-US`) and prefixes the resolved ISO currency code. Financial screens use the currency returned by their API response or report metadata. They do not use a hardcoded `EGP`, `SAR`, or `USD` fallback for accounting operations.

Currency is shown beside totals, invoice amounts, payments, wallet balances, ledger values, and report values. A missing context is treated as an API contract/error state rather than an invitation to guess a currency.

## Scope boundaries

This phase does not add conversion, exchange rates, multi-currency accounting, or historical recalculation. Cafeteria currency behavior remains a separate deferred scope and is not silently changed by this alignment.

## Verification

Backend service tests cover report metadata currency and the existing fees/wallet response contracts. TypeScript, focused lint, unit tests, and production builds are required after changes to financial response shapes or formatting.
