import httpClient from './http-client';
import type {
  CreateExpensePayload,
  CreatePurchasePayload,
  Expense,
  ExpenseCategory,
  ExpensesResponse,
  FinanceEmployee,
  IncomeStatement,
  PayrollRun,
  Payslip,
  Purchase,
  PurchasesResponse,
  Supplier,
  SalaryStructure,
  UpsertSalaryStructurePayload,
} from '@/types/finance-operations';

const BASE_URL = '/finance';

export type ExpenseListParams = {
  from?: string;
  to?: string;
  category?: string;
  status?: string;
};

export type PurchaseListParams = {
  from?: string;
  to?: string;
  status?: string;
};

export const financeOperationsApi = {
  // Expenses
  listExpenses: (params: ExpenseListParams) =>
    httpClient.get<ExpensesResponse>(`${BASE_URL}/expenses`, { params }),
  createExpense: (payload: CreateExpensePayload) =>
    httpClient.post<Expense>(`${BASE_URL}/expenses`, payload),
  approveExpense: (id: string) =>
    httpClient.post<Expense>(`${BASE_URL}/expenses/${id}/approve`),
  rejectExpense: (id: string) =>
    httpClient.post<Expense>(`${BASE_URL}/expenses/${id}/reject`),
  reverseExpense: (id: string, reason: string) =>
    httpClient.post<Expense>(`${BASE_URL}/expenses/${id}/reverse`, { reason }),
  deleteExpense: (id: string) =>
    httpClient.delete(`${BASE_URL}/expenses/${id}`),
  listExpenseCategories: () =>
    httpClient.get<{ items: ExpenseCategory[] }>(`${BASE_URL}/expense-categories`),

  // Salary structures & employees
  listSalaryStructures: () =>
    httpClient.get<{ items: SalaryStructure[] }>(`${BASE_URL}/salary-structures`),
  upsertSalaryStructure: (employeeUserId: string, payload: UpsertSalaryStructurePayload) =>
    httpClient.put<SalaryStructure>(
      `${BASE_URL}/salary-structures/${employeeUserId}`,
      payload,
    ),
  listEmployees: () =>
    httpClient.get<{ items: FinanceEmployee[] }>(`${BASE_URL}/employees`),

  // Payroll runs
  generatePayrollRun: (payload: { year: number; month: number; confirmRegenerate?: boolean }) =>
    httpClient.post<PayrollRun>(`${BASE_URL}/payroll-runs/generate`, payload),
  listPayrollRuns: () =>
    httpClient.get<{ items: PayrollRun[] }>(`${BASE_URL}/payroll-runs`),
  getPayrollRun: (id: string) =>
    httpClient.get<PayrollRun>(`${BASE_URL}/payroll-runs/${id}`),
  updatePayrollRunItem: (
    runId: string,
    itemId: string,
    payload: { allowances?: number; deductions?: number },
  ) =>
    httpClient.patch(
      `${BASE_URL}/payroll-runs/${runId}/items/${itemId}`,
      payload,
    ),
  approvePayrollRun: (id: string) =>
    httpClient.post<PayrollRun>(`${BASE_URL}/payroll-runs/${id}/approve`),
  payPayrollRun: (id: string) =>
    httpClient.post<PayrollRun>(`${BASE_URL}/payroll-runs/${id}/pay`),
  reversePayrollRun: (id: string, reason: string) =>
    httpClient.post<PayrollRun>(`${BASE_URL}/payroll-runs/${id}/reverse`, { reason }),

  // My payslips (current employee only, enforced by backend)
  listMyPayslips: () =>
    httpClient.get<{ items: Payslip[] }>(`${BASE_URL}/my-payslips`),

  // Suppliers (combobox search + quick add)
  listSuppliers: (search?: string) =>
    httpClient.get<{ items: Supplier[] }>(`${BASE_URL}/suppliers`, {
      params: search ? { search } : undefined,
    }),
  createSupplier: (payload: { name: string; phone?: string }) =>
    httpClient.post<Supplier>(`${BASE_URL}/suppliers`, payload),

  // Purchases
  listPurchases: (params: PurchaseListParams) =>
    httpClient.get<PurchasesResponse>(`${BASE_URL}/purchases`, { params }),
  createPurchase: (payload: CreatePurchasePayload) =>
    httpClient.post<Purchase>(`${BASE_URL}/purchases`, payload),
  receivePurchase: (id: string) =>
    httpClient.post<Purchase>(`${BASE_URL}/purchases/${id}/receive`),
  payPurchase: (
    id: string,
    payload?: { amount?: number; paymentMethod?: string; idempotencyKey?: string },
  ) => httpClient.post<Purchase>(`${BASE_URL}/purchases/${id}/pay`, payload ?? {}),
  cancelPurchase: (id: string, reason: string) =>
    httpClient.post<Purchase>(`${BASE_URL}/purchases/${id}/cancel`, { reason }),
  returnPurchase: (
    id: string,
    payload: { amount?: number; reason: string; paymentMethod?: string; idempotencyKey?: string },
  ) => httpClient.post<Purchase>(`${BASE_URL}/purchases/${id}/return`, payload),
  reversePurchase: (id: string, reason: string) =>
    httpClient.post<Purchase>(`${BASE_URL}/purchases/${id}/reverse`, { reason }),

  // Income statement
  getIncomeStatement: (params: { from: string; to: string }) =>
    httpClient.get<IncomeStatement>(`${BASE_URL}/income-statement`, { params }),
};
