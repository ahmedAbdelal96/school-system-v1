# Payment Plan Configuration Flow

## Accountant flow

1. Open Finance → Payment configuration.
2. Select the academic year.
3. Select a school, grade, or class scope.
4. Enter an internal/Arabic plan name.
5. Add one or more options, such as Full payment or an installment option.
6. Enter an explicit date for every installment.
7. Save as Draft, review, then Activate.

The interface supports Arabic and English and uses the existing academic-year, grade-level, and class APIs. A class scope is only available after selecting its grade.

## Invoice-generation flow

Invoice generation can select an active payment option. The backend resolves the applicable policy from the student’s academic scope and validates that the option belongs to that policy. A policy schedule cannot be overridden by an arbitrary due date. A scheduled plan cannot be combined with multi-term invoice generation because that would duplicate the schedule across term invoices.

## Lifecycle

- Draft: editable and never used for invoice generation.
- Active: used for new invoices; activating a replacement archives another active version for the same scope.
- Archived: retained for history and not used for new invoices.

Historical invoices retain their schedule snapshot and existing installment/payment/ledger records.
