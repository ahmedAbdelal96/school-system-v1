import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  EngagementChannelFilter,
  EngagementDetailsSortBy,
  EngagementDetailsSortOrder,
  EngagementOverviewTimeGrain,
} from '../dto';

export type EngagementReportScope = 'school';
export type EngagementReportAlertLevel = 'info' | 'warning' | 'critical';

export class EngagementReportMetadataEntity {
  @ApiProperty()
  reportKey: string;

  @ApiProperty()
  generatedAt: Date;

  @ApiProperty({ enum: ['school'], example: 'school' })
  scope: EngagementReportScope;

  @ApiProperty({ enum: EngagementOverviewTimeGrain })
  timeGrain: EngagementOverviewTimeGrain;

  @ApiProperty({ type: 'object', additionalProperties: true })
  filtersApplied: Record<string, unknown>;
}

export class EngagementReportAlertEntity {
  @ApiProperty({ enum: ['info', 'warning', 'critical'] })
  level: EngagementReportAlertLevel;

  @ApiProperty()
  code: string;

  @ApiProperty()
  message: string;
}

export class EngagementOverviewSummaryEntity {
  @ApiProperty()
  announcementCount: number;

  @ApiProperty()
  announcementReadCount: number;

  @ApiProperty()
  announcementReadRate: number;

  @ApiProperty()
  notificationCount: number;

  @ApiProperty()
  notificationSentCount: number;

  @ApiProperty()
  notificationDeliveryRate: number;

  @ApiProperty()
  notificationReadCount: number;

  @ApiProperty()
  notificationReadRate: number;

  @ApiProperty()
  messagingChatCount: number;

  @ApiProperty()
  messagingMessageCount: number;

  @ApiProperty()
  messagingActiveMemberCount: number;

  @ApiProperty()
  messagingAdoptionRate: number;
}

export class EngagementOverviewTrendPointEntity {
  @ApiProperty()
  bucketKey: string;

  @ApiProperty()
  label: string;

  @ApiProperty()
  announcements: number;

  @ApiProperty()
  announcementReads: number;

  @ApiProperty()
  notifications: number;

  @ApiProperty()
  notificationsSent: number;

  @ApiProperty()
  notificationsRead: number;

  @ApiProperty()
  messages: number;
}

export class EngagementChannelBreakdownEntity {
  @ApiProperty({ enum: EngagementChannelFilter })
  channel: EngagementChannelFilter;

  @ApiProperty()
  total: number;

  @ApiProperty()
  deliveredOrRead: number;

  @ApiProperty()
  rate: number;
}

export class EngagementTypeBreakdownEntity {
  @ApiProperty({ enum: EngagementChannelFilter })
  channel: EngagementChannelFilter;

  @ApiProperty()
  type: string;

  @ApiProperty()
  count: number;
}

export class EngagementAudienceBreakdownEntity {
  @ApiProperty()
  audience: string;

  @ApiProperty()
  count: number;
}

export class EngagementOverviewBreakdownEntity {
  @ApiProperty({ type: () => [EngagementChannelBreakdownEntity] })
  byChannel: EngagementChannelBreakdownEntity[];

  @ApiProperty({ type: () => [EngagementTypeBreakdownEntity] })
  byType: EngagementTypeBreakdownEntity[];

  @ApiProperty({ type: () => [EngagementAudienceBreakdownEntity] })
  byAudience: EngagementAudienceBreakdownEntity[];
}

export class EngagementOverviewDetailRowEntity {
  @ApiProperty()
  id: string;

  @ApiProperty({ enum: EngagementChannelFilter })
  channel: EngagementChannelFilter;

  @ApiProperty()
  type: string;

  @ApiProperty()
  title: string;

  @ApiProperty()
  audience: string;

  @ApiProperty()
  createdAt: string;

  @ApiProperty()
  engagementRate: number;

  @ApiProperty({ enum: ['info', 'warning', 'critical'] })
  level: EngagementReportAlertLevel;

  @ApiProperty()
  reason: string;
}

export class EngagementOverviewDetailsPaginationEntity {
  @ApiProperty()
  page: number;

  @ApiProperty()
  limit: number;

  @ApiProperty()
  total: number;

  @ApiProperty()
  totalPages: number;

  @ApiProperty({ enum: EngagementDetailsSortBy })
  sortBy: EngagementDetailsSortBy;

  @ApiProperty({ enum: EngagementDetailsSortOrder })
  sortOrder: EngagementDetailsSortOrder;
}

export class EngagementOverviewResponseEntity {
  @ApiProperty({ type: () => EngagementReportMetadataEntity })
  metadata: EngagementReportMetadataEntity;

  @ApiProperty({ type: () => EngagementOverviewSummaryEntity })
  summary: EngagementOverviewSummaryEntity;

  @ApiPropertyOptional({ type: () => [EngagementReportAlertEntity] })
  alerts?: EngagementReportAlertEntity[];
}

export class EngagementOverviewTrendResponseEntity extends EngagementOverviewResponseEntity {
  @ApiProperty({ type: () => [EngagementOverviewTrendPointEntity] })
  trend: EngagementOverviewTrendPointEntity[];
}

export class EngagementOverviewBreakdownResponseEntity extends EngagementOverviewResponseEntity {
  @ApiProperty({ type: () => EngagementOverviewBreakdownEntity })
  breakdown: EngagementOverviewBreakdownEntity;
}

export class EngagementOverviewDetailsResponseEntity extends EngagementOverviewResponseEntity {
  @ApiProperty({ type: () => [EngagementOverviewDetailRowEntity] })
  rows: EngagementOverviewDetailRowEntity[];

  @ApiProperty({ type: () => EngagementOverviewDetailsPaginationEntity })
  pagination: EngagementOverviewDetailsPaginationEntity;
}
