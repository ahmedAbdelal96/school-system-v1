import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  AnnouncementType,
  AnnouncementStatus,
  PriorityLevel,
  NotificationChannel,
  ReactionType,
} from '../../../../shared/constants/announcement-event.enums';

export class AnnouncementTargetAudienceEntity {
  @ApiPropertyOptional({
    description: 'Target user roles',
    example: ['Teacher', 'Student'],
  })
  roles?: string[];

  @ApiPropertyOptional({
    description: 'Target class IDs',
    example: ['123e4567-e89b-12d3-a456-426614174000'],
  })
  classes?: string[];

  @ApiPropertyOptional({
    description: 'Target student IDs',
    example: ['123e4567-e89b-12d3-a456-426614174000'],
  })
  students?: string[];

  @ApiPropertyOptional({
    description: 'Target parent IDs',
    example: ['123e4567-e89b-12d3-a456-426614174000'],
  })
  parents?: string[];

  @ApiPropertyOptional({
    description: 'Target department names',
    example: ['Science', 'Mathematics'],
  })
  departments?: string[];
}

export class AnnouncementNotificationSettingsEntity {
  @ApiProperty({
    description: 'Notifications enabled',
    example: true,
  })
  enabled: boolean;

  @ApiProperty({
    description: 'Notification channels',
    example: ['Push', 'Email'],
    enum: NotificationChannel,
  })
  channels: NotificationChannel[];

  @ApiProperty({
    description: 'Send immediately',
    example: true,
  })
  sendImmediately: boolean;
}

export class AnnouncementAttachmentEntity {
  @ApiProperty({
    description: 'Attachment type',
    example: 'Image',
    enum: ['Image', 'Document', 'Video', 'Link'],
  })
  type: 'Image' | 'Document' | 'Video' | 'Link';

  @ApiProperty({
    description: 'Attachment URL',
    example: 'https://storage.example.com/file.pdf',
  })
  url: string;

  @ApiPropertyOptional({
    description: 'Attachment name',
    example: 'Schedule.pdf',
  })
  name?: string;

  @ApiPropertyOptional({
    description: 'Alt text for images',
    example: 'School event poster',
  })
  alt?: string;
}

export class AnnouncementAnalyticsEntity {
  @ApiProperty({
    description: 'Number of views',
    example: 1250,
  })
  views: number;

  @ApiProperty({
    description: 'Number of unique views',
    example: 980,
  })
  uniqueViews: number;

  @ApiProperty({
    description: 'Number of comments',
    example: 45,
  })
  comments: number;

  @ApiProperty({
    type: 'object',
    description: 'Reactions count by type',
    additionalProperties: { type: 'number' },
    example: { Like: 120, Love: 30, Celebrate: 15 },
  })
  reactions: Record<ReactionType, number>;

  @ApiProperty({
    type: 'object',
    description: 'Notification statistics',
    additionalProperties: { type: 'number' },
    example: {
      sent: 950,
      delivered: 920,
      opened: 780,
    },
  })
  notifications: {
    sent: number;
    delivered: number;
    opened: number;
  };
}

export class AnnouncementEntity {
  @ApiProperty({
    description: 'Announcement ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  id: string;

  @ApiProperty({
    description: 'Announcement type',
    enum: AnnouncementType,
    example: AnnouncementType.Academic,
  })
  type: AnnouncementType;

  @ApiProperty({
    description: 'Announcement status',
    enum: AnnouncementStatus,
    example: AnnouncementStatus.Published,
  })
  status: AnnouncementStatus;

  @ApiProperty({
    description: 'Priority level',
    enum: PriorityLevel,
    example: PriorityLevel.Medium,
  })
  priority: PriorityLevel;

  @ApiProperty({
    description: 'Title in English',
    example: 'Mid-term Exam Schedule',
  })
  title: string;

  @ApiPropertyOptional({
    description: 'Title in Arabic',
    example: 'جدول امتحانات الفصل الدراسي الأول',
  })
  titleAr?: string;

  @ApiProperty({
    description: 'Content in English',
    example: 'The mid-term exams will start next Monday...',
  })
  content: string;

  @ApiPropertyOptional({
    description: 'Content in Arabic',
    example: 'ستبدأ امتحانات الفصل الدراسي الأول يوم الاثنين القادم...',
  })
  contentAr?: string;

  @ApiPropertyOptional({
    description: 'Short summary',
    example: 'Exam schedule for grades 9-12',
  })
  summary?: string;

  @ApiPropertyOptional({
    description: 'Summary in Arabic',
    example: 'جدول امتحانات للمراحل 9-12',
  })
  summaryAr?: string;

  @ApiProperty({
    description: 'Target audience',
    type: AnnouncementTargetAudienceEntity,
  })
  targetAudience: AnnouncementTargetAudienceEntity;

  @ApiPropertyOptional({
    description: 'Notification settings',
    type: AnnouncementNotificationSettingsEntity,
  })
  notifications?: AnnouncementNotificationSettingsEntity;

  @ApiPropertyOptional({
    description: 'Attachments',
    type: [AnnouncementAttachmentEntity],
  })
  attachments?: AnnouncementAttachmentEntity[];

  @ApiPropertyOptional({
    description: 'External links',
    type: [Object],
    example: [{ title: 'Registration Form', url: 'https://forms.google.com/...' }],
  })
  links?: Array<{ title: string; url: string; type?: string }>;

  @ApiPropertyOptional({
    description: 'Publish date/time',
    example: '2024-11-20T09:00:00Z',
  })
  publishAt?: Date;

  @ApiPropertyOptional({
    description: 'Expiration date/time',
    example: '2024-11-30T23:59:59Z',
  })
  expireAt?: Date;

  @ApiProperty({
    description: 'Auto archive flag',
    example: true,
  })
  autoArchive: boolean;

  @ApiProperty({
    description: 'Allow comments',
    example: true,
  })
  allowComments: boolean;

  @ApiProperty({
    description: 'Require comment moderation',
    example: false,
  })
  requireCommentModeration: boolean;

  @ApiProperty({
    description: 'Allow reactions',
    example: true,
  })
  allowReactions: boolean;

  @ApiProperty({
    description: 'Creator user ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  createdBy: string;

  @ApiPropertyOptional({
    description: 'Creator name',
    example: 'Dr. Ahmed Mohamed',
  })
  createdByName?: string;

  @ApiProperty({
    description: 'School ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  schoolId: string;

  @ApiProperty({
    description: 'Creation timestamp',
    example: '2024-11-19T10:00:00Z',
  })
  createdAt: Date;

  @ApiProperty({
    description: 'Last update timestamp',
    example: '2024-11-19T10:00:00Z',
  })
  updatedAt: Date;

  @ApiPropertyOptional({
    description: 'Analytics data',
    type: AnnouncementAnalyticsEntity,
  })
  analytics?: AnnouncementAnalyticsEntity;
}

export class AnnouncementWithInteractionsEntity extends AnnouncementEntity {
  @ApiPropertyOptional({
    description: "User's reaction to this announcement",
    enum: ReactionType,
    example: ReactionType.Like,
  })
  userReaction?: ReactionType;

  @ApiPropertyOptional({
    description: "User's RSVP status (for event announcements)",
    example: 'Attending',
  })
  userRsvp?: 'Attending' | 'NotAttending' | 'Maybe';

  @ApiPropertyOptional({
    description: 'Recent comments',
    type: [Object],
    example: [
      {
        id: '123e4567-e89b-12d3-a456-426614174000',
        content: 'Thank you for the information!',
        authorName: 'Sarah Ahmed',
        createdAt: '2024-11-19T11:00:00Z',
      },
    ],
  })
  recentComments?: Array<{
    id: string;
    content: string;
    authorName: string;
    createdAt: Date;
  }>;
}

export class PaginatedAnnouncementsResponse {
  @ApiProperty({
    description: 'Array of announcements',
    type: [AnnouncementWithInteractionsEntity],
  })
  data: AnnouncementWithInteractionsEntity[];

  @ApiProperty({
    description: 'Pagination metadata',
    example: {
      page: 1,
      limit: 10,
      total: 25,
      totalPages: 3,
    },
  })
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };

  @ApiPropertyOptional({
    description: 'Additional metadata',
    example: {
      unreadCount: 5,
      urgentCount: 2,
    },
  })
  meta?: {
    unreadCount?: number;
    urgentCount?: number;
  };
}
