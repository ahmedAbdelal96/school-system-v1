import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class FeeStructureEntity {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  schoolId!: string;

  @ApiProperty({ nullable: true })
  academicYearId?: string | null;

  @ApiProperty({ nullable: true })
  gradeLevelId?: string | null;

  @ApiProperty({ nullable: true })
  classId?: string | null;

  @ApiProperty()
  scope!: string;

  @ApiProperty()
  feeType!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty()
  amount!: number;

  @ApiProperty()
  currency!: string;

  @ApiProperty()
  installments!: number;

  @ApiProperty()
  isActive!: boolean;
}

export class FeeInstallmentEntity {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  sequenceNo!: number;

  @ApiProperty()
  amount!: number;

  @ApiProperty()
  paidAmount!: number;

  @ApiProperty()
  balance!: number;

  @ApiProperty()
  dueDate!: string;

  @ApiProperty()
  status!: string;
}

export class FeeInvoiceEntity {
  @ApiProperty()
  id!: string;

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
  totalAmount!: number;

  @ApiProperty()
  paidAmount!: number;

  @ApiProperty()
  balanceAmount!: number;

  @ApiProperty()
  status!: string;

  @ApiProperty()
  issueDate!: string;

  @ApiProperty()
  dueDate!: string;

  @ApiProperty({ description: 'Backend-resolved school currency' })
  currency!: string;

  @ApiProperty()
  isLocked!: boolean;

  @ApiProperty({ nullable: true })
  lockedAt?: string | null;

  @ApiProperty()
  isVoided!: boolean;

  @ApiProperty({ nullable: true })
  voidedAt?: string | null;

  @ApiProperty({ nullable: true })
  voidReason?: string | null;

  @ApiProperty({ type: [FeeInstallmentEntity] })
  installments!: FeeInstallmentEntity[];
}

export class FeePaymentEntity {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  invoiceId!: string;

  @ApiProperty()
  amount!: number;

  @ApiProperty()
  method!: string;

  @ApiProperty()
  receiptNumber!: string;

  @ApiProperty()
  idempotencyKey!: string;

  @ApiProperty()
  paymentDate!: string;

  @ApiProperty({ description: 'Backend-resolved school currency' })
  currency!: string;
}

export class FeeAdjustmentEntity {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  invoiceId!: string;

  @ApiProperty()
  type!: string;

  @ApiProperty()
  amount!: number;

  @ApiProperty()
  reason!: string;

  @ApiProperty()
  effectiveDate!: string;

  @ApiProperty({ description: 'Backend-resolved school currency' })
  currency!: string;
}

export class StudentLedgerEntryEntity {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  date!: string;

  @ApiProperty()
  entryType!: 'INVOICE' | 'INSTALLMENT' | 'PAYMENT' | 'ADJUSTMENT' | 'REVERSAL';

  @ApiProperty()
  direction!: 'DEBIT' | 'CREDIT';

  @ApiProperty()
  amount!: number;

  @ApiProperty()
  balanceAfter!: number;

  @ApiProperty()
  reference!: string;

  @ApiProperty()
  note!: string;
}

export class PaginatedResponseEntity<T> {
  @ApiProperty()
  page!: number;

  @ApiProperty()
  limit!: number;

  @ApiProperty()
  total!: number;

  @ApiProperty()
  totalPages!: number;

  data!: T[];
}

export class FeeReminderCandidateEntity {
  @ApiProperty()
  invoiceId!: string;

  @ApiProperty()
  invoiceNumber!: string;

  @ApiProperty()
  studentId!: string;

  @ApiProperty()
  studentName!: string;

  @ApiProperty()
  dueDate!: string;

  @ApiProperty()
  balanceAmount!: number;

  @ApiProperty()
  daysOverdue!: number;
}

export class FeeDayCloseSummaryEntity {
  @ApiProperty()
  date!: string;

  @ApiProperty({ nullable: true })
  cashierUserId?: string | null;

  @ApiProperty()
  paymentsCount!: number;

  @ApiProperty()
  paymentsTotal!: number;

  @ApiProperty()
  adjustmentsCount!: number;

  @ApiProperty()
  creditAdjustmentsTotal!: number;

  @ApiProperty()
  debitAdjustmentsTotal!: number;

  @ApiProperty()
  netMovement!: number;
}
