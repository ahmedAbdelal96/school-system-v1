/**
 * Finance operations contract (expenses, payroll, purchases, income statement).
 * Mirrors the backend `/finance/*` API. Amounts may arrive as numbers or
 * numeric strings; the UI never does float math for display totals that the
 * backend already provides.
 */

export type MoneyValue = number | string;

export type ExpenseCategory = {
  key: string;
  labelAr: string;
  labelEn?: string;
};

export type Expense = {
  id: string;
  category: string;
  categoryLabel?: string;
  categoryLabelAr?: string;
  amount: MoneyValue;
  date: string;
  paymentMethod: string;
  description?: string | null;
  status: string;
  requiresApproval?: boolean;
  currency?: string;
  createdAt?: string;
};

export type ExpenseTotals = {
  total?: MoneyValue;
  grandTotal?: MoneyValue;
  pendingTotal?: MoneyValue;
  approvedTotal?: MoneyValue;
  count?: number;
  byCategory?: CategoryTotal[] | Record<string, MoneyValue>;
};

export type ExpensesResponse = {
  items: Expense[];
  totals?: ExpenseTotals;
  currency?: string;
};

export type CreateExpensePayload = {
  category: string;
  amount: number;
  date: string;
  paymentMethod: string;
  description?: string;
  requiresApproval?: boolean;
};

export type SalaryLine = {
  label: string;
  amount: MoneyValue;
};

export type SalaryStructure = {
  id: string;
  employeeUserId: string;
  employeeName: string;
  role: string;
  baseSalary: MoneyValue;
  allowances: SalaryLine[];
  deductions: SalaryLine[];
  netMonthly: MoneyValue;
  currency: string;
  isActive: boolean;
};

export type UpsertSalaryStructurePayload = {
  baseSalary: number;
  allowances: { label: string; amount: number }[];
  deductions: { label: string; amount: number }[];
  isActive?: boolean;
};

export type FinanceEmployee = {
  userId: string;
  name: string;
  role: string;
};

export type PayrollRunItem = {
  id: string;
  employeeUserId: string;
  employeeName: string;
  baseSalary: MoneyValue;
  /** Monthly totals, or itemized lines depending on backend serialization. */
  allowances: MoneyValue | SalaryLine[];
  deductions: MoneyValue | SalaryLine[];
  absenceDeduction: MoneyValue;
  netPay: MoneyValue;
};

export type PayrollRun = {
  id: string;
  year: number;
  month: number;
  status: string;
  totalNet: MoneyValue;
  currency?: string;
  items?: PayrollRunItem[];
  createdAt?: string;
  approvedAt?: string | null;
  paidAt?: string | null;
};

export type Payslip = PayrollRunItem & {
  year: number;
  month: number;
  status: string;
  currency?: string;
  paidAt?: string | null;
};

export type PurchaseItem = {
  id?: string;
  name: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
};

export type Supplier = {
  id: string;
  name: string;
  phone?: string | null;
  purchasesCount?: number;
  unpaidTotal?: number;
};

export type Purchase = {
  id: string;
  supplierId?: string | null;
  supplierName: string;
  items?: PurchaseItem[];
  amount: MoneyValue;
  date: string;
  description?: string | null;
  status: string;
  paymentMethod?: string | null;
  currency?: string;
  receivedAt?: string | null;
  paidAt?: string | null;
  createdAt?: string;
};

export type PurchasesResponse = {
  items: Purchase[];
  totals?: { total?: MoneyValue; unpaidTotal?: MoneyValue; count?: number };
  currency?: string;
};

export type CreatePurchasePayload = {
  supplierId?: string;
  supplierName?: string;
  amount?: number;
  items?: Array<{ name: string; quantity: number; unitPrice: number }>;
  date: string;
  description?: string;
  status?: string;
  paymentMethod?: string;
};

export type CategoryTotal = {
  category?: string;
  key?: string;
  label?: string;
  labelAr?: string;
  total?: MoneyValue;
  amount?: MoneyValue;
};

export type IncomeStatement = {
  from?: string;
  to?: string;
  currency?: string;
  revenue: { total: MoneyValue; byCategory?: CategoryTotal[] | Record<string, MoneyValue> };
  expenses: { total: MoneyValue; byCategory?: CategoryTotal[] | Record<string, MoneyValue> };
  payroll: { total: MoneyValue };
  purchases: { total: MoneyValue };
  netProfit: MoneyValue;
  ledger: {
    postedJournals: number;
    skippedPostings: { sourceType: string; sourceId: string; reason: string }[];
    skippedPostingsCount?: number;
  };
};
