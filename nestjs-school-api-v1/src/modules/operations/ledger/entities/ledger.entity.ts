import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class LedgerAccountEntity {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  schoolId!: string;

  @ApiProperty()
  code!: string;

  @ApiProperty()
  name!: string;

  @ApiPropertyOptional({ nullable: true })
  nameAr?: string | null;

  @ApiProperty()
  type!: string;

  @ApiProperty()
  normalBalance!: string;

  @ApiPropertyOptional({ nullable: true })
  parentAccountId?: string | null;

  @ApiProperty()
  isActive!: boolean;

  @ApiPropertyOptional({ nullable: true })
  createdBy?: string | null;

  @ApiProperty()
  createdAt!: string;

  @ApiProperty()
  updatedAt!: string;
}

export class LedgerAccountTreeEntity extends LedgerAccountEntity {
  @ApiPropertyOptional({ type: () => LedgerAccountTreeEntity, isArray: true })
  children?: LedgerAccountTreeEntity[];
}

export class LedgerJournalEntity {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  schoolId!: string;

  @ApiProperty()
  journalNo!: string;

  @ApiProperty()
  journalDate!: string;

  @ApiProperty()
  sourceType!: string;

  @ApiPropertyOptional({ nullable: true })
  sourceId?: string | null;

  @ApiProperty()
  sourceEventType!: string;

  @ApiPropertyOptional({ nullable: true })
  description?: string | null;

  @ApiProperty()
  status!: string;

  @ApiProperty()
  currency!: string;

  @ApiProperty()
  totalDebit!: number;

  @ApiProperty()
  totalCredit!: number;

  @ApiPropertyOptional({ nullable: true })
  sourceIdempotencyKey?: string | null;

  @ApiPropertyOptional({ nullable: true })
  requestHash?: string | null;

  @ApiPropertyOptional({ nullable: true })
  reversalOfJournalId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  financialPeriodId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  auditMeta?: Record<string, unknown> | null;

  @ApiPropertyOptional({ nullable: true })
  createdBy?: string | null;

  @ApiProperty()
  createdAt!: string;

  @ApiProperty()
  updatedAt!: string;

  @ApiProperty()
  postingCount!: number;
}

export class LedgerPostingEntity {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  schoolId!: string;

  @ApiProperty()
  journalId!: string;

  @ApiProperty()
  lineNo!: number;

  @ApiProperty()
  accountId!: string;

  @ApiProperty()
  direction!: string;

  @ApiProperty()
  amount!: number;

  @ApiProperty()
  currency!: string;

  @ApiPropertyOptional({ nullable: true })
  studentId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  invoiceId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  paymentId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  adjustmentId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  reversalId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  walletId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  cafeteriaOrderId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  termId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  classId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  memo?: string | null;

  @ApiPropertyOptional({ nullable: true })
  dimensionMeta?: Record<string, unknown> | null;

  @ApiProperty()
  createdAt!: string;
}

export class LedgerStatementEntryEntity {
  @ApiProperty()
  postingId!: string;

  @ApiProperty()
  journalId!: string;

  @ApiProperty()
  journalNo!: string;

  @ApiProperty()
  journalDate!: string;

  @ApiProperty()
  sourceType!: string;

  @ApiPropertyOptional({ nullable: true })
  sourceId?: string | null;

  @ApiProperty()
  sourceEventType!: string;

  @ApiPropertyOptional({ nullable: true })
  description?: string | null;

  @ApiProperty()
  status!: string;

  @ApiProperty()
  accountId!: string;

  @ApiProperty()
  accountCode!: string;

  @ApiProperty()
  accountName!: string;

  @ApiProperty()
  direction!: string;

  @ApiProperty()
  amount!: number;

  @ApiProperty()
  currency!: string;

  @ApiPropertyOptional({ nullable: true })
  studentId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  invoiceId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  paymentId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  adjustmentId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  reversalId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  walletId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  cafeteriaOrderId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  termId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  classId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  memo?: string | null;

  @ApiProperty()
  createdAt!: string;

  @ApiProperty()
  runningBalance!: number;
}

export class LedgerStudentStatementSummaryEntity {
  @ApiProperty()
  openingBalance!: number;

  @ApiProperty()
  debitTotal!: number;

  @ApiProperty()
  creditTotal!: number;

  @ApiProperty()
  closingBalance!: number;
}

export class LedgerStudentStatementResponseEntity {
  @ApiProperty()
  studentId!: string;

  @ApiPropertyOptional({ nullable: true })
  currency?: string | null;

  @ApiPropertyOptional({ nullable: true })
  dateFrom?: string | null;

  @ApiPropertyOptional({ nullable: true })
  dateTo?: string | null;

  @ApiProperty({ type: LedgerStudentStatementSummaryEntity })
  summary!: LedgerStudentStatementSummaryEntity;

  @ApiProperty({ type: [LedgerStatementEntryEntity] })
  entries!: LedgerStatementEntryEntity[];
}

export class LedgerTrialBalanceRowEntity {
  @ApiProperty()
  accountId!: string;

  @ApiProperty()
  code!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  type!: string;

  @ApiProperty()
  normalBalance!: string;

  @ApiProperty()
  debitTotal!: number;

  @ApiProperty()
  creditTotal!: number;

  @ApiProperty()
  balance!: number;
}

export class LedgerTrialBalanceSummaryEntity {
  @ApiProperty()
  totalDebit!: number;

  @ApiProperty()
  totalCredit!: number;

  @ApiProperty()
  difference!: number;
}

export class LedgerReconciliationBucketEntity {
  @ApiProperty()
  sourceCount!: number;

  @ApiProperty()
  ledgerCount!: number;

  @ApiProperty()
  sourceTotal!: number;

  @ApiProperty()
  ledgerTotal!: number;

  @ApiProperty()
  difference!: number;

  @ApiProperty()
  matched!: boolean;

  @ApiProperty()
  missingJournalCount!: number;

  @ApiProperty()
  duplicateJournalCount!: number;
}

export class LedgerReconciliationSummaryEntity {
  @ApiPropertyOptional({ nullable: true })
  dateFrom?: string | null;

  @ApiPropertyOptional({ nullable: true })
  dateTo?: string | null;

  @ApiProperty({ type: LedgerReconciliationBucketEntity })
  invoices!: LedgerReconciliationBucketEntity;

  @ApiProperty({ type: LedgerReconciliationBucketEntity })
  payments!: LedgerReconciliationBucketEntity;

  @ApiProperty({ type: LedgerReconciliationBucketEntity })
  adjustments!: LedgerReconciliationBucketEntity;

  @ApiProperty({ type: LedgerReconciliationBucketEntity })
  reversals!: LedgerReconciliationBucketEntity;

  @ApiProperty()
  missingLedgerJournalsCount!: number;

  @ApiProperty()
  duplicateConflictingJournalCount!: number;

  @ApiProperty()
  matched!: boolean;
}

export class LedgerBackfillDryRunDetailEntity {
  @ApiProperty()
  sourceType!: string;

  @ApiProperty()
  sourceId!: string;

  @ApiProperty()
  sourceEventType!: string;

  @ApiProperty()
  amount!: number;

  @ApiProperty({
    enum: [
      'ALREADY_JOURNALED',
      'WOULD_CREATE',
      'SKIPPED_MISSING_ACCOUNT',
      'SKIPPED_UNSUPPORTED_METHOD',
      'SKIPPED_INVALID_STATE',
    ],
  })
  status!: string;

  @ApiProperty()
  reason!: string;
}

export class LedgerBackfillDryRunBucketEntity {
  @ApiProperty()
  sourceCount!: number;

  @ApiProperty()
  alreadyJournaledCount!: number;

  @ApiProperty()
  wouldCreateCount!: number;

  @ApiProperty()
  skippedCount!: number;

  @ApiProperty()
  missingAccountCount!: number;

  @ApiProperty()
  unsupportedMethodCount!: number;

  @ApiProperty()
  estimatedDebitTotal!: number;

  @ApiProperty()
  estimatedCreditTotal!: number;

  @ApiPropertyOptional({ type: [LedgerBackfillDryRunDetailEntity], nullable: true })
  details?: LedgerBackfillDryRunDetailEntity[] | null;
}

export class LedgerBackfillDryRunResponseEntity {
  @ApiPropertyOptional({ nullable: true })
  dateFrom?: string | null;

  @ApiPropertyOptional({ nullable: true })
  dateTo?: string | null;

  @ApiProperty({ type: LedgerBackfillDryRunBucketEntity })
  invoices!: LedgerBackfillDryRunBucketEntity;

  @ApiProperty({ type: LedgerBackfillDryRunBucketEntity })
  payments!: LedgerBackfillDryRunBucketEntity;

  @ApiProperty({ type: LedgerBackfillDryRunBucketEntity })
  adjustments!: LedgerBackfillDryRunBucketEntity;

  @ApiProperty({ type: LedgerBackfillDryRunBucketEntity })
  reversals!: LedgerBackfillDryRunBucketEntity;
}

export class LedgerBackfillApplyResultEntity {
  @ApiProperty()
  sourceType!: string;

  @ApiProperty()
  sourceId!: string;

  @ApiProperty()
  sourceEventType!: string;

  @ApiProperty({
    enum: [
      'CREATED',
      'SKIPPED_ALREADY_JOURNALED',
      'SKIPPED_MISSING_ACCOUNT',
      'SKIPPED_UNSUPPORTED_METHOD',
      'SKIPPED_INVALID_STATE',
      'FAILED',
    ],
  })
  status!: string;

  @ApiPropertyOptional({ nullable: true })
  journalId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  reason?: string | null;
}

export class LedgerBackfillApplyResponseEntity {
  @ApiProperty()
  processedCount!: number;

  @ApiProperty()
  createdCount!: number;

  @ApiProperty()
  skippedCount!: number;

  @ApiProperty()
  failedCount!: number;

  @ApiProperty({ type: [LedgerBackfillApplyResultEntity] })
  results!: LedgerBackfillApplyResultEntity[];
}

export class LedgerTrialBalanceResponseEntity {
  @ApiPropertyOptional({ nullable: true })
  currency?: string | null;

  @ApiPropertyOptional({ nullable: true })
  dateFrom?: string | null;

  @ApiPropertyOptional({ nullable: true })
  dateTo?: string | null;

  @ApiProperty({ type: LedgerTrialBalanceSummaryEntity })
  summary!: LedgerTrialBalanceSummaryEntity;

  @ApiProperty({ type: [LedgerTrialBalanceRowEntity] })
  rows!: LedgerTrialBalanceRowEntity[];
}

export class LedgerSeedAccountsResponseEntity {
  @ApiProperty()
  createdCount!: number;

  @ApiProperty()
  updatedCount!: number;

  @ApiProperty()
  skippedCount!: number;

  @ApiProperty({ type: [String] })
  affectedCodes!: string[];

  @ApiProperty({ type: [String] })
  createdCodes!: string[];

  @ApiProperty({ type: [String] })
  updatedCodes!: string[];

  @ApiProperty({ type: [String] })
  skippedCodes!: string[];
}

export class FinanceCurrencyResolutionRowEntity {
  @ApiProperty()
  entityType!: string;

  @ApiProperty()
  entityId!: string;

  @ApiPropertyOptional({ nullable: true })
  reference?: string | null;

  @ApiPropertyOptional({ nullable: true })
  transactionDate?: string | null;

  @ApiPropertyOptional({ nullable: true })
  amount?: number | null;

  @ApiProperty()
  status!: 'DETERMINISTIC' | 'AMBIGUOUS' | 'RESOLVED';

  @ApiProperty()
  reason!: string;

  @ApiPropertyOptional({ nullable: true })
  evidence?: Record<string, unknown> | null;
}

export class FinanceCurrencyResolutionDryRunEntity {
  @ApiProperty()
  schoolId!: string;

  @ApiProperty()
  generatedAt!: string;

  @ApiProperty()
  unresolvedCount!: number;

  @ApiProperty()
  deterministicCount!: number;

  @ApiProperty()
  ambiguousCount!: number;

  @ApiProperty()
  resolvedCount!: number;

  @ApiProperty({ type: [FinanceCurrencyResolutionRowEntity] })
  rows!: FinanceCurrencyResolutionRowEntity[];
}

export class FinanceReconciliationDryRunEntity {
  @ApiProperty()
  summary!: LedgerReconciliationSummaryEntity;

  @ApiProperty()
  safeDeterministicRepairCount!: number;

  @ApiProperty()
  humanDecisionCount!: number;

  @ApiProperty()
  criticalBlockerCount!: number;

  @ApiProperty({ type: [String] })
  policyNotes!: string[];
}

export class FinanceReconciliationApplySafeEntity {
  @ApiProperty()
  appliedCount!: number;

  @ApiProperty()
  skippedCount!: number;

  @ApiProperty({ type: [String] })
  skippedReasons!: string[];
}
