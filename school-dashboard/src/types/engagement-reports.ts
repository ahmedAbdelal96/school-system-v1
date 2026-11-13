export type EngagementOverviewTimeGrain = 'day' | 'week' | 'month';
export type EngagementChannel = 'announcements' | 'notifications' | 'messaging';
export type EngagementDetailsSortBy = 'createdAt' | 'engagementRate' | 'audience' | 'channel';
export type EngagementDetailsSortOrder = 'asc' | 'desc';
export type EngagementAlertLevel = 'info' | 'warning' | 'critical';

export interface EngagementOverviewQueryDto {
  schoolId?: string;
  channel?: EngagementChannel;
  dateFrom: string;
  dateTo: string;
  timeGrain?: EngagementOverviewTimeGrain;
  page?: number;
  limit?: number;
  sortBy?: EngagementDetailsSortBy;
  sortOrder?: EngagementDetailsSortOrder;
}

export interface EngagementReportMetadata {
  reportKey: string;
  generatedAt: string;
  scope: 'school';
  timeGrain: EngagementOverviewTimeGrain;
  filtersApplied: Record<string, unknown>;
}

export interface EngagementReportAlert {
  level: EngagementAlertLevel;
  code: string;
  message: string;
}

export interface EngagementOverviewSummary {
  announcementCount: number;
  announcementReadCount: number;
  announcementReadRate: number;
  notificationCount: number;
  notificationSentCount: number;
  notificationDeliveryRate: number;
  notificationReadCount: number;
  notificationReadRate: number;
  messagingChatCount: number;
  messagingMessageCount: number;
  messagingActiveMemberCount: number;
  messagingAdoptionRate: number;
}

export interface EngagementOverviewTrendPoint {
  bucketKey: string;
  label: string;
  announcements: number;
  announcementReads: number;
  notifications: number;
  notificationsSent: number;
  notificationsRead: number;
  messages: number;
}

export interface EngagementChannelBreakdown {
  channel: EngagementChannel;
  total: number;
  deliveredOrRead: number;
  rate: number;
}

export interface EngagementTypeBreakdown {
  channel: EngagementChannel;
  type: string;
  count: number;
}

export interface EngagementAudienceBreakdown {
  audience: string;
  count: number;
}

export interface EngagementOverviewBreakdown {
  byChannel: EngagementChannelBreakdown[];
  byType: EngagementTypeBreakdown[];
  byAudience: EngagementAudienceBreakdown[];
}

export interface EngagementOverviewDetailRow {
  id: string;
  channel: EngagementChannel;
  type: string;
  title: string;
  audience: string;
  createdAt: string;
  engagementRate: number;
  level: EngagementAlertLevel;
  reason: string;
}

export interface EngagementOverviewDetailsPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  sortBy: EngagementDetailsSortBy;
  sortOrder: EngagementDetailsSortOrder;
}

export interface EngagementOverviewResponse {
  metadata: EngagementReportMetadata;
  summary: EngagementOverviewSummary;
  alerts?: EngagementReportAlert[];
}

export interface EngagementOverviewTrendResponse extends EngagementOverviewResponse {
  trend: EngagementOverviewTrendPoint[];
}

export interface EngagementOverviewBreakdownResponse extends EngagementOverviewResponse {
  breakdown: EngagementOverviewBreakdown;
}

export interface EngagementOverviewDetailsResponse extends EngagementOverviewResponse {
  rows: EngagementOverviewDetailRow[];
  pagination: EngagementOverviewDetailsPagination;
}