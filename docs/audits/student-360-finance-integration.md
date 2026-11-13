# Student 360 Finance Operations Audit & Integration

## 1. Reused Backend Finance Endpoints

| Finance Action | Route & Method | Payload DTO | Guard / Permission | React Query Hook | Integration UX |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **List Fee Invoices** | `GET /fees-finance/invoices` | `QueryFeeInvoicesDto` | `@Auth({ roles: ['Accountant', 'Admin', 'Superadmin', 'Manager'] })` | `useFeeInvoices` | Fee Invoices Table |
| **Get Student Ledger** | `GET /fees-finance/ledger/:studentId` | `QueryStudentLedgerDto` | `@Auth({ roles: ['Accountant', 'Admin', 'Superadmin', 'Manager'] })` | `useStudentLedger` | Ledger Timeline Table |
| **Generate Invoice** | `POST /fees-finance/invoices/generate` | `GenerateInvoicesDto` | `@Auth({ roles: ['Accountant', 'Admin', 'Superadmin', 'Manager'] })` | `useGenerateInvoices` | Modal Form (`GenerateInvoiceModal`) |
| **Post Payment** | `POST /fees-finance/payments` | `PostPaymentDto` | `@Auth({ roles: ['Accountant', 'Admin', 'Superadmin', 'Manager'] })` | `usePostPayment` | Modal Form (`RecordPaymentModal`) |
| **Create Adjustment** | `POST /fees-finance/adjustments` | `CreateAdjustmentDto` | `@Auth({ roles: ['Accountant', 'Admin', 'Superadmin', 'Manager'] })` | `useCreateAdjustment` | Modal Form (`AddAdjustmentModal`) |
| **Waive Balance / Discount** | `POST /fees-finance/invoices/:id/waive` | `WaiveInvoiceBalanceDto` | `@Auth({ roles: ['Accountant', 'Admin', 'Superadmin', 'Manager'] })` | `useWaiveInvoiceBalance` | Modal Form (`WaiveInvoiceModal`) |
| **Cancel Invoice** | `POST /fees-finance/invoices/:id/cancel` | `InvoiceActionDto` | `@Auth({ roles: ['Accountant', 'Admin', 'Superadmin', 'Manager'] })` | `useCancelInvoice` | Confirmation Dialog |
| **Full Module Deep-Link** | `/admin/fees-finance?studentId=:id` | N/A | Inherited | N/A | External Link Button |

---

## 2. Invalidation & Cache Synchronization Map

On execution of any finance mutation in `FeesAccountTab`:
- `feesFinanceKeys.all` (`['fees-finance']`) is invalidated.
- Automatic background refetch updates:
  1. Outstanding Balance, Total Invoiced, and Total Paid summary metrics.
  2. Fee Invoices table (`useFeeInvoices`).
  3. Student Ledger timeline (`useStudentLedger`).
  4. Header & Overview finance alerts.
