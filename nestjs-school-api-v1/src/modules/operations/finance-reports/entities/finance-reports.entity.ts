import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class FinanceReportMetadataEntity {
  @ApiProperty()
  reportKey!: string;

  @ApiProperty()
  generatedAt!: string;

  @ApiProperty()
  scope!: 'school';

  @ApiProperty({ description: 'Backend-resolved school currency' })
  currency!: string;

  @ApiProperty()
  filtersApplied!: Record<string, unknown>;
}

export class FinanceOverviewSummaryEntity {
  @ApiProperty()
  totalInvoiced!: number;

  @ApiProperty()
  totalCollectedGross!: number;

  @ApiProperty()
  totalCollectedNet!: number;

  @ApiProperty()
  outstandingBalance!: number;

  @ApiProperty()
  collectionRate!: number;

  @ApiProperty()
  overdueRate!: number;

  @ApiPropertyOptional()
  totalInvoicedLabelAr?: string;

  @ApiPropertyOptional()
  totalReversed?: number;

  @ApiPropertyOptional()
  totalCollectedNetLabelAr?: string;

  @ApiPropertyOptional()
  outstandingLabelAr?: string;

  @ApiPropertyOptional()
  overdueTotal?: number;

  @ApiPropertyOptional()
  overdueLabelAr?: string;

  @ApiPropertyOptional()
  overdueInvoices?: number;

  @ApiPropertyOptional()
  overdueStudents?: number;

  @ApiPropertyOptional()
  dueTodayTotal?: number;

  @ApiPropertyOptional()
  dueTodayLabelAr?: string;

  @ApiPropertyOptional()
  studentCreditTotal?: number;

  @ApiPropertyOptional()
  studentCreditLabelAr?: string;

  @ApiPropertyOptional()
  asOfDate?: string;

  @ApiPropertyOptional()
  timeZone?: string;

  @ApiPropertyOptional()
  collectionRateLabelAr?: string;

  @ApiPropertyOptional()
  overdueRateLabelAr?: string;

  @ApiPropertyOptional({ type: 'object', additionalProperties: true })
  definitions?: Record<string, unknown>;
}

export class FinanceOverviewResponseEntity {
  @ApiProperty({ type: FinanceReportMetadataEntity })
  metadata!: FinanceReportMetadataEntity;

  @ApiProperty({ type: FinanceOverviewSummaryEntity })
  summary!: FinanceOverviewSummaryEntity;
}

export class FinanceTrendPointEntity {
  @ApiProperty()
  bucketKey!: string;

  @ApiProperty()
  grossCollections!: number;

  @ApiProperty()
  reversals!: number;

  @ApiProperty()
  netCollections!: number;
}

export class FinanceTrendResponseEntity extends FinanceOverviewResponseEntity {
  @ApiProperty({ type: [FinanceTrendPointEntity] })
  trend!: FinanceTrendPointEntity[];
}

export class FinanceMethodBreakdownRowEntity {
  @ApiProperty()
  method!: string;

  @ApiProperty()
  count!: number;

  @ApiProperty()
  grossAmount!: number;

  @ApiProperty()
  reversedAmount!: number;

  @ApiProperty()
  netAmount!: number;
}

export class FinanceBreakdownResponseEntity extends FinanceOverviewResponseEntity {
  @ApiProperty({ type: [FinanceMethodBreakdownRowEntity] })
  paymentMethodBreakdown!: FinanceMethodBreakdownRowEntity[];
}

export class FinanceOverdueSnapshotRowEntity {
  @ApiProperty()
  invoiceId!: string;

  @ApiProperty()
  invoiceNumber!: string;

  @ApiProperty()
  studentId!: string;

  @ApiProperty()
  studentName!: string;

  @ApiPropertyOptional({ nullable: true })
  studentNameAr?: string | null;

  @ApiPropertyOptional({ nullable: true })
  studentCode?: string | null;

  @ApiProperty()
  issueDate!: string;

  @ApiProperty()
  dueDate!: string;

  @ApiProperty()
  status!: string;

  @ApiProperty()
  balanceAmount!: number;

  @ApiPropertyOptional()
  overdueAmount?: number;

  @ApiPropertyOptional()
  overdueLabelAr?: string;

  @ApiProperty()
  daysOverdue!: number;
}

export class FinanceOverduePaginationEntity {
  @ApiProperty()
  page!: number;

  @ApiProperty()
  limit!: number;

  @ApiProperty()
  total!: number;

  @ApiProperty()
  totalPages!: number;
}

export class FinanceOverdueSnapshotResponseEntity extends FinanceOverviewResponseEntity {
  @ApiProperty({ type: [FinanceOverdueSnapshotRowEntity] })
  rows!: FinanceOverdueSnapshotRowEntity[];

  @ApiProperty({ type: FinanceOverduePaginationEntity })
  pagination!: FinanceOverduePaginationEntity;
}

export class FinanceAgingBucketRowEntity {
  @ApiProperty()
  bucket!: string;

  @ApiProperty()
  invoiceCount!: number;

  @ApiProperty()
  balanceAmount!: number;
}

export class FinanceAgingResponseEntity extends FinanceOverviewResponseEntity {
  @ApiProperty({ type: [FinanceAgingBucketRowEntity] })
  buckets!: FinanceAgingBucketRowEntity[];
}

export class FinanceAgingTrendPointEntity {
  @ApiProperty()
  bucketKey!: string;

  @ApiProperty()
  current!: number;

  @ApiProperty()
  days1To30!: number;

  @ApiProperty()
  days31To60!: number;

  @ApiProperty()
  days61To90!: number;

  @ApiProperty()
  days90Plus!: number;
}

export class FinanceAgingTrendResponseEntity extends FinanceOverviewResponseEntity {
  @ApiProperty({ type: [FinanceAgingTrendPointEntity] })
  trend!: FinanceAgingTrendPointEntity[];
}

export class FinanceOverdueFollowUpRowEntity {
  @ApiProperty()
  invoiceId!: string;

  @ApiProperty()
  invoiceNumber!: string;

  @ApiProperty()
  studentId!: string;

  @ApiProperty()
  studentName!: string;

  @ApiPropertyOptional({ nullable: true })
  studentNameAr?: string | null;

  @ApiPropertyOptional({ nullable: true })
  studentCode?: string | null;

  @ApiProperty()
  dueDate!: string;

  @ApiProperty()
  daysOverdue!: number;

  @ApiProperty()
  ageBucket!: string;

  @ApiProperty()
  severity!: string;

  @ApiPropertyOptional()
  overdueAmount?: number;

  @ApiPropertyOptional()
  overdueLabelAr?: string;

  @ApiProperty()
  balanceAmount!: number;
}

export class FinanceOverdueFollowUpResponseEntity extends FinanceOverviewResponseEntity {
  @ApiProperty({ type: [FinanceOverdueFollowUpRowEntity] })
  rows!: FinanceOverdueFollowUpRowEntity[];

  @ApiProperty({ type: FinanceOverduePaginationEntity })
  pagination!: FinanceOverduePaginationEntity;
}

export class FinanceLifecycleTrendPointEntity {
  @ApiProperty()
  bucketKey!: string;

  @ApiProperty()
  open!: number;

  @ApiProperty()
  partial!: number;

  @ApiProperty()
  paid!: number;

  @ApiProperty()
  overdue!: number;
}

export class FinanceLifecycleTrendResponseEntity extends FinanceOverviewResponseEntity {
  @ApiProperty({ type: [FinanceLifecycleTrendPointEntity] })
  trend!: FinanceLifecycleTrendPointEntity[];
}

export class FinanceImpactSummaryEntity {
  @ApiProperty()
  totalReversals!: number;

  @ApiProperty()
  totalCreditAdjustments!: number;

  @ApiProperty()
  totalDebitAdjustments!: number;

  @ApiProperty()
  totalWaivers!: number;

  @ApiPropertyOptional()
  totalStudentCreditFromAdjustments?: number;

  @ApiPropertyOptional()
  studentCreditLabelAr?: string;

  @ApiProperty()
  netImpact!: number;
}

export class FinanceImpactSummaryResponseEntity extends FinanceOverviewResponseEntity {
  @ApiProperty({ type: FinanceImpactSummaryEntity })
  impact!: FinanceImpactSummaryEntity;
}

export class FinanceDayCloseRowEntity {
  @ApiProperty()
  closeDate!: string;

  @ApiProperty()
  cashierUserId!: string | null;

  @ApiProperty()
  cashierName!: string | null;

  @ApiProperty()
  paymentsCount!: number;

  @ApiProperty()
  paymentsTotal!: number;

  @ApiProperty()
  reversalsTotal!: number;

  @ApiProperty()
  netMovement!: number;
}

export class FinanceMethodPerformanceRowEntity {
  @ApiProperty()
  method!: string;

  @ApiProperty()
  count!: number;

  @ApiProperty()
  grossAmount!: number;

  @ApiProperty()
  reversedAmount!: number;

  @ApiProperty()
  netAmount!: number;
}

export class FinanceCashierPerformanceRowEntity {
  @ApiProperty()
  cashierUserId!: string;

  @ApiProperty()
  cashierName!: string;

  @ApiProperty()
  count!: number;

  @ApiProperty()
  grossAmount!: number;

  @ApiProperty()
  reversedAmount!: number;

  @ApiProperty()
  netAmount!: number;
}

export class FinanceOperationsSummaryEntity {
  @ApiProperty()
  closedDays!: number;

  @ApiProperty()
  totalPaymentsCount!: number;

  @ApiProperty()
  totalPaymentsGross!: number;

  @ApiProperty()
  totalReversals!: number;

  @ApiProperty()
  totalNetMovement!: number;
}

export class FinanceOperationsResponseEntity extends FinanceOverviewResponseEntity {
  @ApiProperty({ type: FinanceOperationsSummaryEntity })
  operationsSummary!: FinanceOperationsSummaryEntity;

  @ApiProperty({ type: [FinanceDayCloseRowEntity] })
  dayCloseRows!: FinanceDayCloseRowEntity[];

  @ApiProperty({ type: [FinanceMethodPerformanceRowEntity] })
  methodPerformance!: FinanceMethodPerformanceRowEntity[];

  @ApiProperty({ type: [FinanceCashierPerformanceRowEntity] })
  cashierPerformance!: FinanceCashierPerformanceRowEntity[];
}
