# Finance and accounting data flow

```mermaid
flowchart LR
  S[Fee structure] --> I[Student invoice]
  I --> T[Installments]
  T --> P[Payment]
  P --> A[Payment allocations]
  I --> X[Credit or debit adjustment]
  P --> R[Payment reversal]
  I --> L[Derived student ledger]
  P --> L
  X --> L
  I -. best effort .-> J[GL journal]
  P -. best effort .-> J
  X -. best effort .-> J
  R -. best effort .-> J
  W[Wallet/top-up] --> WT[Wallet transaction]
  WT -. optional journal .-> J
  J --> G[Trial balance / reconciliation]
```

Controllers resolve authenticated school context and require school access. The service applies `schoolId` to reads and writes. Admin operations are role-gated; audience routes derive students from authenticated parent/student relationships.

`SchoolSettings.financeMode` is the school-level policy switch. `BillingOnly` permits billing with an explicit skipped-posting warning. `FullAccounting` requires configured core accounts and makes fee posting failures abort the transaction.

The frontend uses `fees-finance.ts`, `finance-reports.ts`, and wallet-funding clients. Student 360 and the full finance workspace are separate UI surfaces over the same fee service.

Primary billing mutations use Prisma transactions. Payment posting is idempotent by school plus `idempotencyKey`; payment intents have create/confirm idempotency and request hashes. Invoice generation has no request-level idempotency key. Ledger creation is attempted in the operational path but missing-account/error handling is non-blocking.

Finance reports aggregate billing records and exclude voided invoices, while student grade/class filters use current summary placement fields. GL reports read journals/postings. Wallet funding and wallet transactions are separate from fee payments. Manual wallet top-up, deduction, and refund now create the wallet mutation, wallet transaction, journal, postings, and journal link in one database transaction; see [wallet lifecycle](../business-flows/wallet-lifecycle.md).

The reliability boundary is explicit: billing source records are operationally authoritative, while GL is an optional side effect until a finance mode is selected.
