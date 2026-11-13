# Financial statements

The system provides Ledger-backed Trial Balance, Profit & Loss, and Balance Sheet
read models. P&L is `Revenue - Expenses`. Balance Sheet is `Assets = Liabilities
+ explicit Equity + current period result`. Reports expose an integrity difference
and are not presented as healthy when Trial Balance is unbalanced.

Automatic year-end close and retained-earnings transfer remain explicit future
commands; the current result is not silently posted into retained earnings.
