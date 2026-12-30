import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  ArrayMinSize,
  IsDateString,
  IsBoolean,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsIn,
  MinLength,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export enum FeeStructureScopeDto {
  School = 'School',
  Grade = 'Grade',
  Class = 'Class',
}

export class CreateFeeStructureDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  academicYearId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  gradeLevelId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  classId?: string;

  @ApiProperty({ enum: FeeStructureScopeDto })
  @IsEnum(FeeStructureScopeDto)
  scope!: FeeStructureScopeDto;

  @ApiProperty()
  @IsString()
  feeType!: string;

  @ApiProperty()
  @IsString()
  title!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  titleAr?: string;

  @ApiProperty()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  amount!: number;

  @ApiPropertyOptional({
    description: 'Deprecated compatibility assertion; server resolves currency',
  })
  @IsOptional()
  @IsString()
  currency?: string;

  @ApiPropertyOptional({ default: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(24)
  installments?: number;
}

export class QueryFeeStructuresDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  academicYearId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  gradeLevelId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  classId?: string;

  @ApiPropertyOptional({ enum: FeeStructureScopeDto })
  @IsOptional()
  @IsEnum(FeeStructureScopeDto)
  scope?: FeeStructureScopeDto;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  feeType?: string;

  @ApiPropertyOptional({ description: 'Server-side search over title, Arabic title and fee type' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  search?: string;

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;
}

export class GenerateInvoicesDto {
  @ApiPropertyOptional({ description: 'Stable retry key for this invoice-generation request' })
  @IsOptional()
  @IsString()
  @MinLength(8)
  @MaxLength(120)
  idempotencyKey?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  structureId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  academicYearId?: string;

  @ApiPropertyOptional({
    description: 'School-approved payment option to apply to generated invoices',
  })
  @IsOptional()
  @IsUUID()
  paymentOptionId?: string;

  @ApiPropertyOptional({
    type: [String],
    description: 'Academic term targets. When provided, invoices are generated per term.',
  })
  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  termIds?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  gradeLevelId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  classId?: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  studentIds?: string[];

  @ApiPropertyOptional({ description: 'Invoice issue date', example: '2026-03-25' })
  @IsOptional()
  @IsDateString()
  issueDate?: string;

  @ApiPropertyOptional({ description: 'First due date', example: '2026-04-05' })
  @IsOptional()
  @IsDateString()
  dueDate?: string;

  @ApiPropertyOptional({
    description:
      'When true, evaluates sibling policies and creates automatic Credit adjustments for qualifying siblings',
    default: true,
  })
  @IsOptional()
  applySiblingDiscounts?: boolean;
}

export enum FeePaymentPolicyStatusDto {
  Draft = 'Draft',
  Active = 'Active',
  Archived = 'Archived',
}

export class FeePaymentOptionInstallmentDto {
  @ApiProperty()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  sequenceNo!: number;

  @ApiProperty({ example: '2026-09-01' })
  @IsDateString()
  dueDate!: string;
}

export class FeePaymentOptionDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(40)
  code!: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  nameAr?: string;

  @ApiProperty()
  @IsBoolean()
  isFullPayment!: boolean;

  @ApiProperty({ minimum: 1, maximum: 24 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(24)
  installmentCount!: number;

  @ApiPropertyOptional({ type: [FeePaymentOptionInstallmentDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => FeePaymentOptionInstallmentDto)
  installments?: FeePaymentOptionInstallmentDto[];

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isEnabled?: boolean;
}

export class CreateFeePaymentPolicyDto {
  @ApiProperty()
  @IsUUID()
  academicYearId!: string;

  @ApiProperty({ enum: FeeStructureScopeDto })
  @IsEnum(FeeStructureScopeDto)
  scope!: FeeStructureScopeDto;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  gradeLevelId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  classId?: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  nameAr?: string;

  @ApiProperty({ type: [FeePaymentOptionDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => FeePaymentOptionDto)
  options!: FeePaymentOptionDto[];
}

export class UpdateFeePaymentPolicyDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  nameAr?: string;

  @ApiPropertyOptional({ type: [FeePaymentOptionDto] })
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => FeePaymentOptionDto)
  options?: FeePaymentOptionDto[];
}

export class QueryFeePaymentPoliciesDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  academicYearId?: string;

  @ApiPropertyOptional({ enum: FeePaymentPolicyStatusDto })
  @IsOptional()
  @IsEnum(FeePaymentPolicyStatusDto)
  status?: FeePaymentPolicyStatusDto;

  @ApiPropertyOptional({ enum: FeeStructureScopeDto })
  @IsOptional()
  @IsEnum(FeeStructureScopeDto)
  scope?: FeeStructureScopeDto;
}

export enum FeeInvoiceStatusDto {
  Open = 'Open',
  Partial = 'Partial',
  Paid = 'Paid',
  Overdue = 'Overdue',
}

export class QueryFeeInvoicesDto {
  @ApiPropertyOptional({
    description: 'Search by invoice number, student name/email/phone, or student ID',
  })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  termId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  studentId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  academicYearId?: string;

  @ApiPropertyOptional({ enum: FeeInvoiceStatusDto })
  @IsOptional()
  @IsEnum(FeeInvoiceStatusDto)
  status?: FeeInvoiceStatusDto;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  dateFrom?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  dateTo?: string;

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;
}

export class PaymentAllocationDto {
  @ApiProperty()
  @IsUUID()
  installmentId!: string;

  @ApiProperty()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  amount!: number;
}

export class PostPaymentDto {
  @ApiProperty()
  @IsUUID()
  invoiceId!: string;

  @ApiProperty()
  @IsUUID()
  studentId!: string;

  @ApiProperty()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  amount!: number;

  @ApiProperty({ enum: ['Cash', 'Card', 'Online', 'BankTransfer'] })
  @IsIn(['Cash', 'Card', 'Online', 'BankTransfer'])
  method!: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  idempotencyKey!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  referenceNo?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  note?: string;

  @ApiPropertyOptional({ type: [PaymentAllocationDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PaymentAllocationDto)
  allocations?: PaymentAllocationDto[];
}

export enum FeeAdjustmentTypeDto {
  Credit = 'Credit',
  Debit = 'Debit',
}

export class CreateAdjustmentDto {
  @ApiProperty()
  @IsUUID()
  invoiceId!: string;

  @ApiProperty()
  @IsUUID()
  studentId!: string;

  @ApiProperty({ enum: FeeAdjustmentTypeDto })
  @IsEnum(FeeAdjustmentTypeDto)
  type!: FeeAdjustmentTypeDto;

  @ApiProperty()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  amount!: number;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MinLength(3)
  reason!: string;

  @ApiPropertyOptional({ example: '2026-03-25' })
  @IsOptional()
  @IsDateString()
  effectiveDate?: string;
}

export class QueryStudentLedgerDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  academicYearId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  dateFrom?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  dateTo?: string;

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;
}

export class InvoiceActionDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  reason?: string;
}

export class WaiveInvoiceBalanceDto {
  @ApiProperty()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  amount!: number;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MinLength(3)
  reason!: string;
}

export class RegenerateInstallmentsDto {
  @ApiProperty()
  @IsUUID()
  invoiceId!: string;

  @ApiProperty({ default: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(36)
  installmentsCount!: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  firstDueDate?: string;

  @ApiPropertyOptional({ default: 30 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(90)
  intervalDays?: number = 30;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  reason?: string;
}

export class MoveInstallmentDueDateDto {
  @ApiProperty()
  @IsDateString()
  dueDate!: string;

  @ApiProperty()
  @IsString()
  reason!: string;
}

export class SplitInstallmentDto {
  @ApiProperty()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  amount!: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  secondDueDate?: string;

  @ApiProperty()
  @IsString()
  reason!: string;
}

export class MergeInstallmentsDto {
  @ApiProperty()
  @IsUUID()
  invoiceId!: string;

  @ApiProperty({ type: [String] })
  @IsArray()
  @IsUUID('4', { each: true })
  installmentIds!: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  mergedDueDate?: string;

  @ApiProperty()
  @IsString()
  reason!: string;
}

export class RecalculateOverdueDto {
  @ApiPropertyOptional({ example: '2026-03-25' })
  @IsOptional()
  @IsDateString()
  referenceDate?: string;
}

export class QueryReminderCandidatesDto {
  @ApiPropertyOptional({ example: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  daysOverdueMin?: number = 1;

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;
}

export class QueryDayCloseDto {
  @ApiProperty()
  @IsDateString()
  date!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  cashierUserId?: string;
}

export class ReversePaymentDto {
  @ApiProperty()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  amount!: number;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  reason!: string;

  @ApiProperty({ description: 'Stable key for safely retrying this reversal of the payment' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  idempotencyKey!: string;
}

export class ReallocatePaymentDto {
  @ApiProperty({ type: [PaymentAllocationDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PaymentAllocationDto)
  allocations!: PaymentAllocationDto[];

  @ApiProperty()
  @IsString()
  reason!: string;
}

export class CloseDayDto {
  @ApiProperty()
  @IsDateString()
  date!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  cashierUserId?: string;
}

export class QueryFinanceExceptionsDto {
  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;
}

export class QueryFinanceAudienceListDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  dateFrom?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  dateTo?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  status?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;

  @ApiPropertyOptional({ enum: ['asc', 'desc'], default: 'desc' })
  @IsOptional()
  @IsString()
  sortOrder?: 'asc' | 'desc' = 'desc';
}

export enum AudiencePaymentMethodDto {
  Online = 'Online',
  Cash = 'Cash',
}

export class CreateAudiencePaymentIntentDto {
  @ApiPropertyOptional({
    description: 'Student ID (required for parent endpoints, ignored for student self endpoint)',
  })
  @IsOptional()
  @IsUUID()
  studentId?: string;

  @ApiPropertyOptional({
    description: 'Invoice ID target. Required when invoiceIds is not provided.',
  })
  @IsOptional()
  @IsUUID()
  invoiceId?: string;

  @ApiPropertyOptional({
    type: [String],
    description: 'Invoice targets to pay together. Used for term-based or multi-term payments.',
  })
  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  invoiceIds?: string[];

  @ApiPropertyOptional({
    type: [String],
    description: 'Legacy installment targets. Kept for backward compatibility only.',
  })
  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  installmentIds?: string[];

  @ApiProperty({
    description: 'Requested payment amount',
    example: 250,
  })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  amount!: number;

  @ApiProperty({
    enum: AudiencePaymentMethodDto,
    description: 'Supported methods in this slice are intentionally minimal',
  })
  @IsEnum(AudiencePaymentMethodDto)
  method!: AudiencePaymentMethodDto;

  @ApiPropertyOptional({ description: 'Country payment channel (card/fawry/wallet/mada/applepay)' })
  @IsOptional()
  @IsString()
  channel?: string;

  @ApiProperty({
    description: 'Create-intent idempotency key',
  })
  @IsString()
  @IsNotEmpty()
  idempotencyKey!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  note?: string;
}

export class ConfirmAudiencePaymentIntentDto {
  @ApiProperty({
    description: 'Confirm-intent idempotency key',
  })
  @IsString()
  @IsNotEmpty()
  idempotencyKey!: string;

  @ApiPropertyOptional({
    description: 'Optional gateway/provider reference if available',
  })
  @IsOptional()
  @IsString()
  providerReference?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  note?: string;
}

export class SiblingDiscountTierDto {
  @ApiProperty({ description: 'Sibling rank index (1 for 1st child, 2 for 2nd, etc.)' })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10)
  rank!: number;

  @ApiProperty({ description: 'Percentage discount for this sibling rank (0-100)' })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  discountPercent!: number;

  @ApiPropertyOptional({ description: 'Optional maximum discount cap amount for this tier' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  maxDiscountAmount?: number;
}

export enum SiblingRankingBasisDto {
  AGE = 'AGE',
  ADMISSION_DATE = 'ADMISSION_DATE',
}

export class UpdateSiblingPolicyDto {
  @ApiPropertyOptional({ default: true })
  @IsOptional()
  enabled?: boolean;

  @ApiPropertyOptional({ enum: SiblingRankingBasisDto, default: SiblingRankingBasisDto.AGE })
  @IsOptional()
  @IsEnum(SiblingRankingBasisDto)
  rankingBasis?: SiblingRankingBasisDto;

  @ApiPropertyOptional({
    type: [String],
    description: 'Fee types eligible for sibling discount',
    default: ['Tuition', 'TUITION', 'Academic', 'Annual'],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  applicableFeeTypes?: string[];

  @ApiPropertyOptional({
    type: [SiblingDiscountTierDto],
    description: 'Tiered discount rates per sibling rank',
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SiblingDiscountTierDto)
  tiers?: SiblingDiscountTierDto[];
}

export class PreviewSiblingDiscountsDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  structureId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  academicYearId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  gradeLevelId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  classId?: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  studentIds?: string[];
}

export class CreateDigitalCheckoutSessionDto {
  @ApiProperty({ description: 'Student ID the payment is being made for' })
  @IsUUID()
  studentId!: string;

  @ApiProperty({ type: [String], description: 'List of invoice IDs to settle' })
  @IsArray()
  @IsUUID('4', { each: true })
  invoiceIds!: string[];

  @ApiProperty({ description: 'Total settlement amount' })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  amount!: number;

  @ApiPropertyOptional({ description: 'Currency code (e.g. EGP, SAR, USD)' })
  @IsOptional()
  @IsString()
  currency?: string;

  @ApiPropertyOptional({
    description: 'Payment method channel',
    enum: ['Online', 'Card', 'ApplePay', 'BankTransfer'],
    default: 'Online',
  })
  @IsOptional()
  @IsString()
  method?: string;

  @ApiPropertyOptional({
    description: 'Country payment channel',
    enum: ['card', 'fawry', 'wallet', 'mada', 'applepay'],
  })
  @IsOptional()
  @IsString()
  channel?: string;

  @ApiPropertyOptional({ description: 'Idempotency key for safe retries' })
  @IsOptional()
  @IsString()
  idempotencyKey?: string;

  @ApiPropertyOptional({ description: 'Optional custom frontend return URL' })
  @IsOptional()
  @IsString()
  returnUrl?: string;
}

export class DigitalCheckoutSessionResponseDto {
  @ApiProperty()
  intentId!: string;

  @ApiPropertyOptional()
  channel?: string;

  @ApiProperty()
  checkoutUrl!: string;

  @ApiProperty()
  amount!: number;

  @ApiProperty()
  currency!: string;

  @ApiProperty()
  status!: string;

  @ApiProperty()
  expiresAt!: Date;

  @ApiPropertyOptional()
  providerReference?: string;
}

export class DigitalTuitionWebhookDto {
  @ApiPropertyOptional()
  @IsOptional()
  type?: string;

  @ApiPropertyOptional()
  @IsOptional()
  obj?: any;

  @ApiPropertyOptional()
  @IsOptional()
  intentId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  transactionId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  success?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  amount?: number;

  @ApiPropertyOptional()
  @IsOptional()
  currency?: string;
}
