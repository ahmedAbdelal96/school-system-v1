import httpClient from './http-client';
import type {
  CreateFinancialPeriodPayload,
  CreateLedgerAccountPayload,
  FinanceAccountMapping,
  FinancialPeriod,
  FinanceReadiness,
  LedgerAccount,
  UpsertFinanceMappingPayload,
  UpdateLedgerAccountPayload,
  BalanceSheetReport,
  LedgerJournal,
  OpeningBalancePayload,
  ProfitAndLossReport,
  CurrencyResolutionDryRun,
  ReconciliationDryRun,
} from '@/types/finance-foundation';

const BASE_URL = '/ledger';

export const financeFoundationApi = {
  getReadiness: () => httpClient.get<FinanceReadiness>(`${BASE_URL}/readiness`),
  listAccounts: () => httpClient.get<LedgerAccount[]>(`${BASE_URL}/accounts`),
  getAccount: (id: string) => httpClient.get<LedgerAccount>(`${BASE_URL}/accounts/${id}`),
  createAccount: (payload: CreateLedgerAccountPayload) => httpClient.post<LedgerAccount>(`${BASE_URL}/accounts`, payload),
  updateAccount: (id: string, payload: UpdateLedgerAccountPayload) => httpClient.patch<LedgerAccount>(`${BASE_URL}/accounts/${id}`, payload),
  setAccountActive: (id: string, isActive: boolean) => httpClient.patch<LedgerAccount>(`${BASE_URL}/accounts/${id}/active`, { isActive }),
  seedDefaultAccounts: () => httpClient.post(`${BASE_URL}/accounts/seed-defaults`),
  listPeriods: () => httpClient.get<FinancialPeriod[]>(`${BASE_URL}/periods`),
  createPeriod: (payload: CreateFinancialPeriodPayload) => httpClient.post<FinancialPeriod>(`${BASE_URL}/periods`, payload),
  closePeriod: (id: string) => httpClient.post<FinancialPeriod>(`${BASE_URL}/periods/${id}/close`),
  reopenPeriod: (id: string) => httpClient.post<FinancialPeriod>(`${BASE_URL}/periods/${id}/reopen`),
  listMappings: () => httpClient.get<FinanceAccountMapping[]>(`${BASE_URL}/mappings`),
  upsertMapping: (payload: UpsertFinanceMappingPayload) => httpClient.put<FinanceAccountMapping>(`${BASE_URL}/mappings`, payload),
  getProfitAndLoss: (params?: { dateFrom?: string; dateTo?: string }) => httpClient.get<ProfitAndLossReport>(`${BASE_URL}/reports/profit-and-loss`, { params }),
  getBalanceSheet: (params?: { dateTo?: string }) => httpClient.get<BalanceSheetReport>(`${BASE_URL}/reports/balance-sheet`, { params }),
  postOpeningBalance: (payload: OpeningBalancePayload) => httpClient.post<LedgerJournal>(`${BASE_URL}/opening-balances`, payload),
  getCurrencyResolutionDryRun: (includeDetails = true) => httpClient.get<CurrencyResolutionDryRun>(`${BASE_URL}/currency-resolutions/dry-run`, { params: { includeDetails } }),
  applyDeterministicCurrencyResolutions: () => httpClient.post(`${BASE_URL}/currency-resolutions/apply-deterministic`),
  resolveCurrency: (payload: { entityType: string; entityId: string; resolvedCurrency: string; reason: string }) => httpClient.post(`${BASE_URL}/currency-resolutions/resolve`, payload),
  getReconciliationDryRun: () => httpClient.get<ReconciliationDryRun>(`${BASE_URL}/reconciliation/dry-run`),
  applySafeReconciliation: () => httpClient.post(`${BASE_URL}/reconciliation/apply-safe`, { confirm: true }),
};
