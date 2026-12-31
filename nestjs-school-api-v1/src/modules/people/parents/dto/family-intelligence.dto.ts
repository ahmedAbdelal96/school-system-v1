import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class FamilyIdentityDto {
  @ApiProperty({ description: 'Parent record ID' })
  id: string;

  @ApiProperty({ description: 'User record ID' })
  userId: string;

  @ApiProperty({ description: 'Full name' })
  fullName: string;

  @ApiPropertyOptional({ description: 'Arabic name' })
  nameAr?: string | null;

  @ApiPropertyOptional({ description: 'Email address' })
  email?: string | null;

  @ApiPropertyOptional({ description: 'Phone number' })
  phone?: string | null;

  @ApiPropertyOptional({ description: 'Avatar URL' })
  avatar?: string | null;

  @ApiPropertyOptional({ description: 'Relationship (Father, Mother, Guardian)' })
  relationship?: string | null;

  @ApiPropertyOptional({ description: 'National ID / Iqama' })
  nationalId?: string | null;

  @ApiPropertyOptional({ description: 'Home address' })
  address?: string | null;

  @ApiProperty({ enum: ['VIP', 'NORMAL', 'AT_RISK'], description: 'Family status classification' })
  status: 'VIP' | 'NORMAL' | 'AT_RISK';

  @ApiProperty({
    enum: ['GOOD_STANDING', 'PENDING', 'OVERDUE', 'DEFAULT'],
    description: 'Financial standing posture',
  })
  financialStanding: 'GOOD_STANDING' | 'PENDING' | 'OVERDUE' | 'DEFAULT';

  @ApiProperty({ description: 'Total children linked' })
  totalChildrenCount: number;

  @ApiProperty({ description: 'Active enrolled children count' })
  activeChildrenCount: number;
}

export class FamilyChildFinancialDto {
  @ApiProperty({ description: 'Total billed tuition/fees for this student' })
  billed: number;

  @ApiProperty({ description: 'Total paid amount for this student' })
  paid: number;

  @ApiProperty({ description: 'Outstanding balance for this student' })
  outstanding: number;

  @ApiProperty({ description: 'Applied sibling discount amount' })
  siblingDiscountAmount: number;

  @ApiProperty({ description: 'Applied sibling discount percentage' })
  siblingDiscountPercent: number;
}

export class FamilyChildItemDto {
  @ApiProperty({ description: 'ParentStudent link ID' })
  id: string;

  @ApiProperty({ description: 'Student ID' })
  studentId: string;

  @ApiProperty({ description: 'Stable student code within the school' })
  studentCode: string;

  @ApiProperty({ description: 'Student full name' })
  fullName: string;

  @ApiPropertyOptional({ description: 'Student Arabic name' })
  nameAr?: string | null;

  @ApiPropertyOptional({ description: 'Student avatar URL' })
  avatar?: string | null;

  @ApiProperty({ description: 'Grade level name' })
  gradeLevel: string;

  @ApiProperty({ description: 'Class / section name' })
  className: string;

  @ApiProperty({ description: 'Student enrollment status' })
  status: string;

  @ApiProperty({ description: 'Sibling birth/admission rank' })
  siblingRank: number;

  @ApiProperty({ description: 'Academic average percentage (0-100)' })
  academicAverage: number;

  @ApiProperty({ description: 'Attendance rate percentage (0-100)' })
  attendanceRate: number;

  @ApiProperty({ type: FamilyChildFinancialDto })
  financial: FamilyChildFinancialDto;
}

export class FamilyAgingBucketsDto {
  @ApiProperty({ description: 'Current due (0-30 days)' })
  current: number;

  @ApiProperty({ description: 'Past due 31-60 days' })
  days30To60: number;

  @ApiProperty({ description: 'Past due 61-90 days' })
  days60To90: number;

  @ApiProperty({ description: 'Past due 90+ days' })
  days90Plus: number;
}

export class FamilyInvoiceSummaryItemDto {
  @ApiProperty({ description: 'Invoice ID' })
  id: string;

  @ApiProperty({ description: 'Invoice number' })
  invoiceNumber: string;

  @ApiProperty({ description: 'Student name' })
  studentName: string;

  @ApiPropertyOptional({ nullable: true })
  studentCode?: string | null;

  @ApiProperty({ description: 'Invoice title' })
  title: string;

  @ApiProperty({ description: 'Gross amount' })
  totalAmount: number;

  @ApiProperty({ description: 'Paid amount' })
  paidAmount: number;

  @ApiProperty({ description: 'Balance amount' })
  balanceAmount: number;

  @ApiProperty({ description: 'Invoice status' })
  status: string;

  @ApiProperty({ description: 'Due date' })
  dueDate: string;
}

export class FamilyPaymentSummaryItemDto {
  @ApiProperty({ description: 'Payment ID' })
  id: string;

  @ApiProperty({ description: 'Receipt number' })
  receiptNumber: string;

  @ApiProperty({ description: 'Student name' })
  studentName: string;

  @ApiPropertyOptional({ nullable: true })
  studentCode?: string | null;

  @ApiProperty({ description: 'Payment amount' })
  amount: number;

  @ApiProperty({ description: 'Payment date' })
  paymentDate: string;

  @ApiProperty({ description: 'Payment method' })
  method: string;
}

export class FamilyFinancialSummaryDto {
  @ApiProperty({ description: 'Currency code' })
  currency: string;

  @ApiProperty({ description: 'Total billed across all children' })
  totalBilled: number;

  @ApiProperty({ description: 'Total paid across all children' })
  totalPaid: number;

  @ApiProperty({ description: 'Total outstanding balance across all children' })
  totalOutstanding: number;

  @ApiProperty({ required: false })
  totalOutstandingLabelAr?: string;

  @ApiProperty({ required: false })
  overdueTotal?: number;

  @ApiProperty({ required: false })
  overdueLabelAr?: string;

  @ApiProperty({ required: false })
  dueTodayTotal?: number;

  @ApiProperty({ required: false })
  studentCreditTotal?: number;

  @ApiProperty({ required: false })
  studentCreditLabelAr?: string;

  @ApiProperty({ description: 'Total sibling discounts applied' })
  totalSiblingDiscounts: number;

  @ApiProperty({ description: 'Total digital wallet balance across all children' })
  totalWalletBalance: number;

  @ApiProperty({ type: FamilyAgingBucketsDto })
  agingBuckets: FamilyAgingBucketsDto;

  @ApiProperty({ type: [FamilyInvoiceSummaryItemDto] })
  invoices: FamilyInvoiceSummaryItemDto[];

  @ApiProperty({ type: [FamilyPaymentSummaryItemDto] })
  payments: FamilyPaymentSummaryItemDto[];

  @ApiProperty({ description: 'Whether financial values are masked for the role' })
  isMasked?: boolean;
}

export class FamilySiblingDiscountItemDto {
  @ApiProperty({ description: 'Adjustment ID' })
  adjustmentId: string;

  @ApiProperty({ description: 'Student ID' })
  studentId: string;

  @ApiProperty({ description: 'Student name' })
  studentName: string;

  @ApiPropertyOptional({ nullable: true })
  studentCode?: string | null;

  @ApiProperty({ description: 'Invoice number' })
  invoiceNumber: string;

  @ApiProperty({ description: 'Sibling rank (e.g. 2 for 2nd child)' })
  siblingRank: number;

  @ApiProperty({ description: 'Discount percentage applied' })
  discountPercent: number;

  @ApiProperty({ description: 'Discount amount credited' })
  discountAmount: number;

  @ApiProperty({ description: 'Effective date' })
  effectiveDate: string;
}

export class FamilyRiskItemDto {
  @ApiProperty({ description: 'Risk ID' })
  id: string;

  @ApiProperty({
    enum: ['FINANCE', 'ACADEMIC', 'ATTENDANCE', 'ADMINISTRATIVE', 'ENGAGEMENT', 'COMPLAINTS'],
  })
  domain: 'FINANCE' | 'ACADEMIC' | 'ATTENDANCE' | 'ADMINISTRATIVE' | 'ENGAGEMENT' | 'COMPLAINTS';

  @ApiProperty({ enum: ['CRITICAL', 'WARNING', 'INFO'] })
  severity: 'CRITICAL' | 'WARNING' | 'INFO';

  @ApiProperty({ description: 'Risk title' })
  title: string;

  @ApiPropertyOptional({ description: 'Arabic title' })
  titleAr?: string;

  @ApiProperty({ description: 'Detailed explanation' })
  explanation: string;

  @ApiPropertyOptional({ description: 'Arabic explanation' })
  explanationAr?: string;

  @ApiPropertyOptional({ description: '1-click CTA button label' })
  ctaLabel?: string;

  @ApiPropertyOptional({ description: 'Arabic CTA button label' })
  ctaLabelAr?: string;

  @ApiPropertyOptional({ description: '1-click CTA target href or action' })
  ctaHref?: string;
}

export class FamilyTimelineItemDto {
  @ApiProperty({ description: 'Event ID' })
  id: string;

  @ApiProperty({
    enum: ['FINANCE', 'ACADEMIC', 'ATTENDANCE', 'ADMINISTRATIVE', 'ENGAGEMENT', 'EVENTS', 'COMPLAINTS'],
  })
  category: 'FINANCE' | 'ACADEMIC' | 'ATTENDANCE' | 'ADMINISTRATIVE' | 'ENGAGEMENT' | 'EVENTS' | 'COMPLAINTS';

  @ApiProperty({ description: 'Event title' })
  title: string;

  @ApiPropertyOptional({ description: 'Arabic title' })
  titleAr?: string;

  @ApiProperty({ description: 'Event description' })
  description: string;

  @ApiPropertyOptional({ description: 'Arabic description' })
  descriptionAr?: string;

  @ApiProperty({ description: 'Event timestamp ISO string' })
  timestamp: string;

  @ApiPropertyOptional({ description: 'Actor name who performed the action' })
  actorName?: string;

  @ApiPropertyOptional({ description: 'Additional structured metadata' })
  metadata?: Record<string, any>;
}

export class ParentEngagementScoreDto {
  @ApiProperty({ description: 'Family/Parent profile ID' })
  familyId: string;

  @ApiProperty({ description: 'Overall engagement score (0-100)' })
  engagementScore: number;

  @ApiProperty({ enum: ['HIGH', 'MEDIUM', 'LOW'], description: 'Engagement posture status' })
  status: 'HIGH' | 'MEDIUM' | 'LOW';

  @ApiProperty({ description: 'Active engagement signals' })
  signals: string[];

  @ApiPropertyOptional({ description: 'Arabic engagement signals' })
  signalsAr?: string[];
}

export class FamilyHealthDimensionDto {
  @ApiProperty({ description: 'Dimension key' })
  key: string;

  @ApiProperty({ description: 'Dimension display label' })
  label: string;

  @ApiPropertyOptional({ description: 'Arabic label' })
  labelAr?: string;

  @ApiProperty({ description: 'Dimension score out of 100' })
  score: number;

  @ApiProperty({ description: 'Max benchmark score', default: 100 })
  maxScore: number;

  @ApiProperty({
    enum: ['EXCELLENT', 'GOOD', 'NEEDS_ATTENTION', 'CRITICAL'],
    description: 'Dimension status tier',
  })
  status: 'EXCELLENT' | 'GOOD' | 'NEEDS_ATTENTION' | 'CRITICAL';
}

export class FamilyHealthRadarDto {
  @ApiProperty({ type: [FamilyHealthDimensionDto] })
  dimensions: FamilyHealthDimensionDto[];

  @ApiProperty({ description: 'Aggregated relationship index (0-100)' })
  relationshipIndex: number;
}

export class FamilyRetentionOpportunityDto {
  @ApiProperty({ description: 'Opportunity ID' })
  id: string;

  @ApiProperty({ description: 'Opportunity title' })
  title: string;

  @ApiPropertyOptional({ description: 'Arabic title' })
  titleAr?: string;

  @ApiProperty({ description: 'Detailed rationale' })
  rationale: string;

  @ApiPropertyOptional({ description: 'Arabic rationale' })
  rationaleAr?: string;

  @ApiProperty({
    enum: ['VIP_RETENTION', 'SIBLING_ENROLLMENT', 'AMBASSADOR_PROGRAM'],
    description: 'Opportunity tier',
  })
  tier: 'VIP_RETENTION' | 'SIBLING_ENROLLMENT' | 'AMBASSADOR_PROGRAM';

  @ApiProperty({ description: 'Recommended CTA label' })
  actionLabel: string;

  @ApiPropertyOptional({ description: 'Arabic CTA label' })
  actionLabelAr?: string;

  @ApiProperty({ description: 'CTA destination URL or action trigger' })
  actionUrl: string;
}

export class FamilyIntelligenceResponseDto {
  @ApiProperty({ type: FamilyIdentityDto })
  family: FamilyIdentityDto;

  @ApiProperty({ type: ParentEngagementScoreDto })
  engagement: ParentEngagementScoreDto;

  @ApiProperty({ type: FamilyHealthRadarDto })
  healthRadar: FamilyHealthRadarDto;

  @ApiProperty({ type: [FamilyRetentionOpportunityDto] })
  opportunities: FamilyRetentionOpportunityDto[];

  @ApiProperty({ type: [FamilyChildItemDto] })
  children: FamilyChildItemDto[];

  @ApiProperty({ type: FamilyFinancialSummaryDto })
  financial: FamilyFinancialSummaryDto;

  @ApiProperty({ type: [FamilySiblingDiscountItemDto] })
  siblingDiscounts: FamilySiblingDiscountItemDto[];

  @ApiProperty({ type: [FamilyRiskItemDto] })
  risks: FamilyRiskItemDto[];

  @ApiProperty({ type: [FamilyTimelineItemDto] })
  timeline: FamilyTimelineItemDto[];
}
