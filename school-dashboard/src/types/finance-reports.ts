export type FinanceTrendTimeGrain = 'day' | 'week' | 'month';
export type FinanceSortOrder = 'asc' | 'desc';
export type FinanceSeverity = 'low' | 'medium' | 'high' | 'critical';
export type FinanceAgingBucket = 'current' | '1_30' | '31_60' | '61_90' | '90_plus';

export interface FinanceOverviewQueryDto {
  dateFrom: string;
  dateTo: string;
  schoolId?: string;
  academicYearId?: string;
  gradeLevelId?: string;
  classId?: string;
  feeType?: string;
  severity?: FinanceSeverity;
  ageBucket?: FinanceAgingBucket;
  cashierUserId?: string;
  timeGrain?: FinanceTrendTimeGrain;
  sortOrder?: FinanceSortOrder;
  page?: number;
  limit?: number;
}

export interface FinanceReportMetadata {
  reportKey: string;
  generatedAt: string;
  scope: 'school';
  currency: string;
  filtersApplied: Record<string, unknown>;
}

export interface FinanceOverviewSummary {
  totalInvoiced: number;
  totalInvoicedLabelAr?: string;
  totalCollectedGross: number;
  totalReversed?: number;
  totalCollectedNet: number;
  totalCollectedNetLabelAr?: string;
  outstandingBalance: number;
  outstandingLabelAr?: string;
  overdueTotal?: number;
  overdueLabelAr?: string;
  overdueInvoices?: number;
  overdueStudents?: number;
  dueTodayTotal?: number;
  dueTodayLabelAr?: string;
  studentCreditTotal?: number;
  studentCreditLabelAr?: string;
  asOfDate?: string;
  timeZone?: string;
  collectionRate: number;
  collectionRateLabelAr?: string;
  overdueRate: number;
  overdueRateLabelAr?: string;
}

export interface FinanceOverviewResponse {
  metadata: FinanceReportMetadata;
  summary: FinanceOverviewSummary;
}

export interface FinanceTrendPoint {
  bucketKey: string;
  grossCollections: number;
  reversals: number;
  netCollections: number;
}

export interface FinanceTrendResponse extends FinanceOverviewResponse {
  trend: FinanceTrendPoint[];
}

export interface FinanceMethodBreakdownRow {
  method: string;
  count: number;
  grossAmount: number;
  reversedAmount: number;
  netAmount: number;
}

export interface FinanceBreakdownResponse extends FinanceOverviewResponse {
  paymentMethodBreakdown: FinanceMethodBreakdownRow[];
}

export interface FinanceOverdueSnapshotRow {
  invoiceId: string;
  invoiceNumber: string;
  studentId: string;
  studentName: string;
  studentNameAr?: string | null;
  studentCode?: string | null;
  issueDate: string;
  dueDate: string;
  status: string;
  balanceAmount: number;
  overdueAmount?: number;
  overdueLabelAr?: string;
  daysOverdue: number;
}

export interface FinanceOverdueSnapshotResponse extends FinanceOverviewResponse {
  rows: FinanceOverdueSnapshotRow[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface FinanceAgingBucketRow {
  bucket: FinanceAgingBucket;
  invoiceCount: number;
  balanceAmount: number;
}

export interface FinanceAgingResponse extends FinanceOverviewResponse {
  buckets: FinanceAgingBucketRow[];
}

export interface FinanceAgingTrendPoint {
  bucketKey: string;
  current: number;
  days1To30: number;
  days31To60: number;
  days61To90: number;
  days90Plus: number;
}

export interface FinanceAgingTrendResponse extends FinanceOverviewResponse {
  trend: FinanceAgingTrendPoint[];
}

export interface FinanceOverdueFollowUpRow {
  invoiceId: string;
  invoiceNumber: string;
  studentId: string;
  studentName: string;
  studentNameAr?: string | null;
  studentCode?: string | null;
  dueDate: string;
  daysOverdue: number;
  ageBucket: FinanceAgingBucket;
  severity: FinanceSeverity;
  overdueAmount?: number;
  overdueLabelAr?: string;
  balanceAmount: number;
}

export interface FinanceOverdueFollowUpResponse extends FinanceOverviewResponse {
  rows: FinanceOverdueFollowUpRow[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface FinanceLifecycleTrendPoint {
  bucketKey: string;
  open: number;
  partial: number;
  paid: number;
  overdue: number;
}

export interface FinanceLifecycleTrendResponse extends FinanceOverviewResponse {
  trend: FinanceLifecycleTrendPoint[];
}

export interface FinanceImpactSummary {
  totalReversals: number;
  totalCreditAdjustments: number;
  totalDebitAdjustments: number;
  totalWaivers: number;
  netImpact: number;
}

export interface FinanceImpactSummaryResponse extends FinanceOverviewResponse {
  impact: FinanceImpactSummary;
}

export interface FinanceDayCloseRow {
  closeDate: string;
  cashierUserId: string | null;
  cashierName: string | null;
  paymentsCount: number;
  paymentsTotal: number;
  reversalsTotal: number;
  netMovement: number;
}

export interface FinanceMethodPerformanceRow {
  method: string;
  count: number;
  grossAmount: number;
  reversedAmount: number;
  netAmount: number;
}

export interface FinanceCashierPerformanceRow {
  cashierUserId: string;
  cashierName: string;
  count: number;
  grossAmount: number;
  reversedAmount: number;
  netAmount: number;
}

export interface FinanceOperationsSummary {
  closedDays: number;
  totalPaymentsCount: number;
  totalPaymentsGross: number;
  totalReversals: number;
  totalNetMovement: number;
}

export interface FinanceOperationsResponse extends FinanceOverviewResponse {
  operationsSummary: FinanceOperationsSummary;
  dayCloseRows: FinanceDayCloseRow[];
  methodPerformance: FinanceMethodPerformanceRow[];
  cashierPerformance: FinanceCashierPerformanceRow[];
}
