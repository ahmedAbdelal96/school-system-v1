export type FinanceMode = 'BillingOnly' | 'FullAccounting';

export type LedgerAccount = {
  id: string;
  code: string;
  name: string;
  nameAr?: string | null;
  type: string;
  normalBalance: string;
  isActive: boolean;
  usage?: { postings: number; childAccounts: number; accountingMappings: number };
};

export type FinancialPeriod = {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  status: 'OPEN' | 'CLOSED';
  closedAt?: string | null;
  reopenedAt?: string | null;
};

export type FinanceAccountMapping = {
  id: string;
  mappingKey: string;
  isActive: boolean;
  account: LedgerAccount;
};

export type FinanceReadiness = {
  mode: FinanceMode;
  currency: string | null;
  accountCount: number;
  openPeriodCount: number;
  missingMappings: string[];
  criticalIssues: string[];
  currencyMismatch: boolean;
  historicalCurrencyGaps: {
    invoices: number;
    payments: number;
    allocations: number;
    adjustments: number;
    reversals: number;
    total: number;
  };
  reconciliation: {
    missingLedgerJournalsCount: number;
    duplicateConflictingJournalCount: number;
  };
  ready: boolean;
};

export type CreateFinancialPeriodPayload = {
  name: string;
  startDate: string;
  endDate: string;
};

export type UpsertFinanceMappingPayload = {
  mappingKey: string;
  accountId: string;
};

export type CreateLedgerAccountPayload = {
  code: string;
  name: string;
  nameAr?: string;
  type: string;
  normalBalance: 'DEBIT' | 'CREDIT';
  parentAccountId?: string;
};

export type UpdateLedgerAccountPayload = {
  name?: string;
  nameAr?: string;
  parentAccountId?: string | null;
};

export type LedgerJournal = {
  id: string;
  schoolId: string;
  journalNo: string;
  journalDate: string;
  sourceType: string;
  sourceId?: string | null;
  sourceEventType: string;
  description?: string | null;
  status: string;
  currency: string;
  totalDebit: number;
  totalCredit: number;
  sourceIdempotencyKey?: string | null;
  financialPeriodId?: string | null;
};

export type OpeningBalanceLinePayload = {
  accountId: string;
  direction: 'DEBIT' | 'CREDIT';
  amount: number;
  memo?: string;
};

export type OpeningBalancePayload = {
  journalDate: string;
  description: string;
  idempotencyKey: string;
  lines: OpeningBalanceLinePayload[];
};

export type LedgerStatementRow = {
  accountId: string;
  code: string;
  name: string;
  type: string;
  normalBalance: string;
  debitTotal: number;
  creditTotal: number;
  balance: number;
};

export type ProfitAndLossReport = {
  currency: string;
  dateFrom: string | null;
  dateTo: string | null;
  revenue: number;
  expenses: number;
  netProfitLoss: number;
  balancedTrialBalance: boolean;
  rows: LedgerStatementRow[];
};

export type BalanceSheetReport = {
  currency: string;
  asOfDate: string;
  assets: number;
  liabilities: number;
  equity: number;
  currentPeriodResult: number;
  totalEquity: number;
  difference: number;
  balanced: boolean;
  rows: LedgerStatementRow[];
};

export type CurrencyResolutionRow = {
  entityType: string;
  entityId: string;
  reference?: string | null;
  transactionDate?: string | null;
  amount?: number | null;
  status: 'DETERMINISTIC' | 'AMBIGUOUS' | 'RESOLVED';
  reason: string;
  evidence?: Record<string, unknown> | null;
};

export type CurrencyResolutionDryRun = {
  schoolId: string;
  generatedAt: string;
  unresolvedCount: number;
  deterministicCount: number;
  ambiguousCount: number;
  resolvedCount: number;
  rows: CurrencyResolutionRow[];
};

export type ReconciliationDryRun = {
  summary: FinanceReadiness['reconciliation'] & {
    invoices: Record<string, number>;
    payments: Record<string, number>;
    adjustments: Record<string, number>;
    reversals: Record<string, number>;
  };
  safeDeterministicRepairCount: number;
  humanDecisionCount: number;
  criticalBlockerCount: number;
  policyNotes: string[];
};
