import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export type ManagementIndicatorDomain = 'COMPLAINTS' | 'STAFF_OPERATIONS' | 'PARTNERS' | 'HEALTH';
export type ManagementIndicatorStatus =
  | 'healthy'
  | 'attention'
  | 'critical'
  | 'unavailable'
  | 'partial'
  | 'restricted'
  | 'not_configured';

export class ManagementIndicatorDto {
  @ApiProperty({ description: 'Stable indicator identifier' })
  key: string;

  @ApiProperty({ enum: ['COMPLAINTS', 'STAFF_OPERATIONS', 'PARTNERS', 'HEALTH'] })
  domain: ManagementIndicatorDomain;

  @ApiProperty({
    enum: [
      'healthy',
      'attention',
      'critical',
      'unavailable',
      'partial',
      'restricted',
      'not_configured',
    ],
  })
  status: ManagementIndicatorStatus;

  @ApiProperty({
    nullable: true,
    description: 'Numeric value, or null when unavailable/restricted',
  })
  value: number | null;

  @ApiPropertyOptional({ description: 'Display unit, such as count, hours, percent, or currency' })
  unit?: string;

  @ApiProperty({ description: 'Persisted source or existing read model used for the metric' })
  source: string;

  @ApiProperty({ description: 'Exact snapshot period represented by the metric' })
  period: string;

  @ApiProperty({ description: 'ISO timestamp at which the metric was generated' })
  freshness: string;

  @ApiProperty({ description: 'Human-readable explanation in English' })
  explanation: string;

  @ApiProperty({ description: 'Human-readable explanation in Arabic' })
  explanationAr: string;

  @ApiPropertyOptional({ description: 'Safe management drill-down URL' })
  actionUrl?: string;

  @ApiPropertyOptional({ description: 'English drill-down label' })
  actionLabel?: string;

  @ApiPropertyOptional({ description: 'Arabic drill-down label' })
  actionLabelAr?: string;

  @ApiPropertyOptional({ description: 'Non-sensitive grouped counts' })
  breakdown?: Record<string, number>;
}

export class ManagementIntelligenceDto {
  @ApiProperty({ description: 'ISO timestamp at which the read model was generated' })
  generatedAt: string;

  @ApiProperty({ type: [ManagementIndicatorDto] })
  indicators: ManagementIndicatorDto[];
}

export class IntelligenceSignalDto {
  @ApiProperty({ description: 'Signal UUID' })
  id: string;

  @ApiProperty({
    enum: ['STUDENT', 'FAMILY', 'CLASS', 'GRADE_LEVEL', 'FINANCE', 'FACILITY'],
    description: 'Entity type',
  })
  entityType: 'STUDENT' | 'FAMILY' | 'CLASS' | 'GRADE_LEVEL' | 'FINANCE' | 'FACILITY';

  @ApiProperty({ description: 'Target entity ID' })
  entityId: string;

  @ApiProperty({ description: 'Signal type identifier' })
  signalType: string;

  @ApiProperty({
    enum: ['CRITICAL', 'WARNING', 'INFO', 'OPPORTUNITY'],
    description: 'Severity level',
  })
  severity: 'CRITICAL' | 'WARNING' | 'INFO' | 'OPPORTUNITY';

  @ApiProperty({ example: 0.95, description: 'Confidence score between 0.0 and 1.0' })
  confidence: number;

  @ApiProperty({ description: 'Signal title' })
  title: string;

  @ApiProperty({ description: 'Signal message' })
  message: string;

  @ApiPropertyOptional({ description: 'Additional structured context' })
  metadata?: Record<string, any>;

  @ApiProperty({ description: 'Creation ISO timestamp' })
  createdAt: string;
}

export class OperationalRiskAlertDto {
  @ApiProperty({ description: 'Alert ID' })
  id: string;

  @ApiProperty({
    enum: ['FINANCE', 'ACADEMIC', 'ATTENDANCE', 'OPERATIONS', 'FAMILY'],
    description: 'Domain category',
  })
  domain: 'FINANCE' | 'ACADEMIC' | 'ATTENDANCE' | 'OPERATIONS' | 'FAMILY';

  @ApiProperty({
    enum: ['CRITICAL', 'WARNING', 'INFO'],
    description: 'Risk severity',
  })
  severity: 'CRITICAL' | 'WARNING' | 'INFO';

  @ApiProperty({ description: 'Target entity' })
  entity: string;

  @ApiProperty({ description: 'Alert title' })
  title: string;

  @ApiPropertyOptional({ description: 'Arabic title' })
  titleAr?: string;

  @ApiProperty({ description: 'Detailed risk message' })
  message: string;

  @ApiPropertyOptional({ description: 'Arabic message' })
  messageAr?: string;

  @ApiProperty({ description: 'Recommended action button label' })
  actionLabel: string;

  @ApiPropertyOptional({ description: 'Arabic action button label' })
  actionLabelAr?: string;

  @ApiProperty({ description: 'Target action URL' })
  actionUrl: string;

  @ApiProperty({ example: 85, description: 'Priority score (1-100)' })
  priorityScore: number;
}

export class OperationalOpportunityDto {
  @ApiProperty({ description: 'Opportunity ID' })
  id: string;

  @ApiProperty({ description: 'Opportunity domain' })
  domain: string;

  @ApiProperty({ description: 'Opportunity title' })
  title: string;

  @ApiPropertyOptional({ description: 'Arabic title' })
  titleAr?: string;

  @ApiProperty({ description: 'Opportunity description' })
  message: string;

  @ApiPropertyOptional({ description: 'Arabic description' })
  messageAr?: string;

  @ApiProperty({ description: 'Action button label' })
  actionLabel: string;

  @ApiPropertyOptional({ description: 'Arabic action button label' })
  actionLabelAr?: string;

  @ApiProperty({ description: 'Action URL' })
  actionUrl: string;
}

export class DomainBriefHighlightDto {
  @ApiProperty({ description: 'Status badge or label' })
  status: string;

  @ApiProperty({ description: 'Highlight summary in English' })
  highlight: string;

  @ApiPropertyOptional({ description: 'Highlight summary in Arabic' })
  highlightAr?: string;

  @ApiPropertyOptional({ description: 'Key metric string' })
  metric?: string;
}

export class DailyExecutiveBriefDto {
  @ApiProperty({ description: 'Personalized greeting in English' })
  greeting: string;

  @ApiPropertyOptional({ description: 'Personalized greeting in Arabic' })
  greetingAr?: string;

  @ApiProperty({ description: 'Overall headline in English' })
  headline: string;

  @ApiPropertyOptional({ description: 'Overall headline in Arabic' })
  headlineAr?: string;

  @ApiProperty({ type: DomainBriefHighlightDto })
  financial: DomainBriefHighlightDto;

  @ApiProperty({ type: DomainBriefHighlightDto })
  academic: DomainBriefHighlightDto;

  @ApiProperty({ type: DomainBriefHighlightDto })
  attendance: DomainBriefHighlightDto;

  @ApiProperty({ type: DomainBriefHighlightDto })
  family: DomainBriefHighlightDto;
}

export class OperationalIntelligenceSummaryDto {
  @ApiProperty({ description: 'Total critical actions count' })
  criticalCount: number;

  @ApiProperty({ description: 'Total warning actions count' })
  warningCount: number;

  @ApiProperty({ description: 'Total opportunities count' })
  opportunityCount: number;

  @ApiProperty({ nullable: true, example: null, description: 'Unavailable until an approved health indicator is defined' })
  campusHealthScore: number | null;
}

export class OperationalIntelligenceResponseDto {
  @ApiProperty({ type: OperationalIntelligenceSummaryDto })
  summary: OperationalIntelligenceSummaryDto;

  @ApiProperty({ type: DailyExecutiveBriefDto })
  dailyBrief: DailyExecutiveBriefDto;

  @ApiProperty({ type: [OperationalRiskAlertDto] })
  risks: OperationalRiskAlertDto[];

  @ApiProperty({ type: [OperationalOpportunityDto] })
  opportunities: OperationalOpportunityDto[];

  @ApiProperty({ type: [IntelligenceSignalDto] })
  signals: IntelligenceSignalDto[];

  @ApiProperty({ type: ManagementIntelligenceDto })
  managementIntelligence: ManagementIntelligenceDto;
}
