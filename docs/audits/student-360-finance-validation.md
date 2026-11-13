# Student 360 Finance Validation Audit

## Confirmed current rules

- Finance operations are scoped by the resolved school and finance permissions on the backend.
- Payments, adjustments, waivers, and invoice generation are server-authoritative and use money values rounded to two decimals.
- Closed, locked, voided, and paid invoices reject further write operations where applicable.
- Payment retries use an idempotency key in the Student 360 flow; recent duplicate signatures and duplicate references are also rejected.
- Invoice generation now rejects a fee structure or selected term from a different academic year, selected students outside the school, and a due date before the issue/term start date.
- Payment method, idempotency key, and adjustment/waiver reasons have non-empty contract validation.

## Date input audit

The shared `components/ui/date-picker` is the canonical finance date control. Student 360 due dates and adjustment effective dates, plus the finance workspace day-close, invoice due date, and adjustment effective date, use it. Payments and waivers continue to use server dates because their current API contracts do not expose an editable date.

## Known limits

- Default ledger accounts are not created by this validation change; invoice journal creation remains safely skipped when the required school accounts are absent.
- The current finance API does not expose an editable payment or waiver effective date, so the UI does not pretend to support one.
- Full frontend type-checking still has unrelated pre-existing Student 360 type errors documented in the development health baseline.
