import httpClient from '@/lib/api/http-client';

export type DeskQueueRow = {
  studentId: string;
  studentCode: string;
  name: string;
  nameAr: string | null;
  overdue: number;
  dueToday: number;
  oldestDueDate: string;
};

export type DeskToday = {
  date: string;
  timeZone: string;
  currency: string | null;
  collectedTodayNet: number;
  overdueTotal: number;
  overdueStudents: number;
  dueTodayTotal: number;
  expensesToday: number;
  expensesTodayCount: number;
  myExpectedCash: number | null;
  myDayClose: {
    expectedCashTotal: number;
    paymentsCount: number;
    paymentsTotal: number;
    reversalsTotal: number;
    cashExpensesTotal: number;
    netMovement: number;
    currency?: string;
    alreadyClosed?: boolean;
    closedAt?: string | null;
  } | null;
  queue: DeskQueueRow[];
};

export type DeskStudentCard = {
  studentId: string;
  studentCode: string;
  name: string;
  nameAr: string | null;
  className: string | null;
  gradeName: string | null;
  outstanding: number;
  overdue: number;
  dueToday: number;
  creditBalance: number;
};

export type DeskInvoice = {
  id: string;
  invoiceNumber: string;
  title: string | null;
  feeType: string | null;
  isActivity: boolean;
  status: string;
  currency: string;
  totalAmount: number;
  paidAmount: number;
  balanceAmount: number;
  dueDate: string;
  isLocked: boolean;
  collectable: boolean;
  dueNow: number;
  installments: Array<{
    id: string;
    sequenceNo: number;
    amount: number;
    paidAmount: number;
    balance: number;
    dueDate: string;
    status: string;
    isOverdue: boolean;
    isDueToday: boolean;
  }>;
};

export type DeskStudent = {
  date: string;
  currency: string | null;
  student: DeskStudentCard;
  invoices: DeskInvoice[];
  wallet: { id: string; balance: number; isFrozen: boolean } | null;
  credits: Array<{ id: string; remainingAmount: number; reason: string }>;
  siblings: DeskStudentCard[];
  recentPayments: Array<{
    id: string;
    amount: number;
    netAmount: number;
    method: string;
    paymentDate: string;
    receiptNumber: string | null;
  }>;
};

export const accountantDeskApi = {
  today: () => httpClient.get<DeskToday>('/fees-finance/desk/today'),
  searchStudents: (search: string) =>
    httpClient.get<Array<{
      id: string; studentCode: string; name: string; nameAr: string | null;
      className: string | null; gradeName: string | null;
    }>>('/fees-finance/desk/students', { params: { search } }),
  student: (studentId: string) =>
    httpClient.get<DeskStudent>(`/fees-finance/desk/student/${studentId}`),
  applyCredit: (
    studentId: string,
    payload: { invoiceId: string; amount?: number; idempotencyKey?: string },
  ) =>
    httpClient.post(`/fees-finance/desk/student/${studentId}/apply-credit`, payload),
  topUpWallet: (walletId: string, amount: number, idempotencyKey: string) =>
    httpClient.post(`/wallet/${walletId}/top-up`, {
      amount,
      paymentMethod: 'Cash',
      idempotencyKey,
    }),
  createWallet: (studentId: string) =>
    httpClient.post(`/wallet/students/${studentId}/create`),
};
