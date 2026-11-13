import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  EventType,
  EventStatus,
  PriorityLevel,
  NotificationChannel,
  ReactionType,
  RecurrenceType,
} from '../../../../shared/constants/announcement-event.enums';

export class EventTargetAudienceEntity {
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
}

export class EventScheduleEntity {
  @ApiProperty({
    description: 'Event start date and time',
    example: '2024-11-25T14:00:00Z',
  })
  startDate: Date;

  @ApiProperty({
    description: 'Event end date and time',
    example: '2024-11-25T16:00:00Z',
  })
  endDate: Date;

  @ApiProperty({
    description: 'Event timezone',
    example: 'Asia/Riyadh',
  })
  timezone: string;
}

export class EventRecurrenceEntity {
  @ApiProperty({
    description: 'Recurrence type',
    enum: RecurrenceType,
    example: RecurrenceType.Weekly,
  })
  type: RecurrenceType;

  @ApiProperty({
    description: 'Recurrence interval',
    example: 1,
  })
  interval: number;

  @ApiPropertyOptional({
    description: 'Days of week for weekly recurrence',
    example: ['Monday', 'Wednesday'],
  })
  daysOfWeek?: string[];

  @ApiPropertyOptional({
    description: 'Day of month for monthly recurrence',
    example: 15,
  })
  dayOfMonth?: number;

  @ApiPropertyOptional({
    description: 'Recurrence end date',
    example: '2024-12-31T23:59:59Z',
  })
  endDate?: Date;
}

export class EventLocationEntity {
  @ApiPropertyOptional({
    description: 'Venue name',
    example: 'School Auditorium',
  })
  venue?: string;

  @ApiPropertyOptional({
    description: 'Room number',
    example: 'Room 101',
  })
  room?: string;

  @ApiPropertyOptional({
    description: 'Location address',
    example: '123 School Street, City, Country',
  })
  address?: string;

  @ApiPropertyOptional({
    description: 'Google Maps link',
    example: 'https://maps.google.com/?q=...',
  })
  mapsLink?: string;
}

export class EventNotificationSettingsEntity {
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
    description: 'Reminder before event (hours)',
    example: 24,
  })
  reminderBefore: number;
}

export class EventAttachmentEntity {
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
    example: 'Event poster.pdf',
  })
  name?: string;

  @ApiPropertyOptional({
    description: 'Alt text for images',
    example: 'Sports day poster',
  })
  alt?: string;
}

export class EventRsvpEntity {
  @ApiProperty({
    description: 'RSVP ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  id: string;

  @ApiProperty({
    description: 'User ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  userId: string;

  @ApiProperty({
    description: 'User name',
    example: 'Ahmed Mohamed',
  })
  userName: string;

  @ApiProperty({
    description: 'RSVP status',
    example: 'Attending',
    enum: ['Attending', 'NotAttending', 'Maybe'],
  })
  status: 'Attending' | 'NotAttending' | 'Maybe';

  @ApiProperty({
    description: 'Number of attendees',
    example: 2,
  })
  attendeesCount: number;

  @ApiProperty({
    description: 'RSVP timestamp',
    example: '2024-11-19T10:00:00Z',
  })
  createdAt: Date;

  @ApiPropertyOptional({
    description: 'Additional notes',
    example: 'Will bring my child',
  })
  notes?: string;
}

export class EventAnalyticsEntity {
  @ApiProperty({
    description: 'Number of views',
    example: 850,
  })
  views: number;

  @ApiProperty({
    description: 'Number of unique views',
    example: 720,
  })
  uniqueViews: number;

  @ApiProperty({
    description: 'RSVP statistics',
    example: {
      total: 150,
      attending: 120,
      notAttending: 15,
      maybe: 15,
    },
  })
  rsvpStats: {
    total: number;
    attending: number;
    notAttending: number;
    maybe: number;
  };

  @ApiProperty({
    description: 'Number of comments',
    example: 32,
  })
  comments: number;

  @ApiProperty({
    type: 'object',
    description: 'Reactions count by type',
    additionalProperties: { type: 'number' },
    example: { Like: 95, Love: 25, Celebrate: 12 },
  })
  reactions: Record<ReactionType, number>;

  @ApiProperty({
    type: 'object',
    description: 'Notification statistics',
    additionalProperties: { type: 'number' },
    example: {
      sent: 750,
      delivered: 720,
      opened: 650,
    },
  })
  notifications: {
    sent: number;
    delivered: number;
    opened: number;
  };
}

export class EventEntity {
  @ApiProperty({
    description: 'Event ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  id: string;

  @ApiProperty({
    description: 'Event type',
    enum: EventType,
    example: EventType.SchoolEvent,
  })
  type: EventType;

  @ApiProperty({
    description: 'Event status',
    enum: EventStatus,
    example: EventStatus.Confirmed,
  })
  status: EventStatus;

  @ApiProperty({
    description: 'Priority level',
    enum: PriorityLevel,
    example: PriorityLevel.Medium,
  })
  priority: PriorityLevel;

  @ApiProperty({
    description: 'Title in English',
    example: 'Parent-Teacher Meeting',
  })
  title: string;

  @ApiPropertyOptional({
    description: 'Title in Arabic',
    example: 'اجتماع أولياء الأمور',
  })
  titleAr?: string;

  @ApiProperty({
    description: 'Description in English',
    example: 'Quarterly parent-teacher meeting to discuss student progress...',
  })
  description: string;

  @ApiPropertyOptional({
    description: 'Description in Arabic',
    example: 'اجتماع أولياء الأمور ربع السنوي لمناقشة تقدم الطلاب...',
  })
  descriptionAr?: string;

  @ApiPropertyOptional({
    description: 'Short summary',
    example: 'Discuss Q3 academic performance',
  })
  summary?: string;

  @ApiProperty({
    description: 'Event schedule',
    type: EventScheduleEntity,
  })
  schedule: EventScheduleEntity;

  @ApiPropertyOptional({
    description: 'Event location',
    type: EventLocationEntity,
  })
  location?: EventLocationEntity;

  @ApiPropertyOptional({
    description: 'Recurrence settings',
    type: EventRecurrenceEntity,
  })
  recurrence?: EventRecurrenceEntity;

  @ApiProperty({
    description: 'Target audience',
    type: EventTargetAudienceEntity,
  })
  targetAudience: EventTargetAudienceEntity;

  @ApiPropertyOptional({
    description: 'Maximum number of attendees',
    example: 100,
  })
  maxAttendees?: number;

  @ApiProperty({
    description: 'Require RSVP',
    example: true,
  })
  requireRsvp: boolean;

  @ApiPropertyOptional({
    description: 'RSVP deadline',
    example: '2024-11-20T23:59:59Z',
  })
  rsvpDeadline?: Date;

  @ApiPropertyOptional({
    description: 'Notification settings',
    type: EventNotificationSettingsEntity,
  })
  notifications?: EventNotificationSettingsEntity;

  @ApiPropertyOptional({
    description: 'Attachments',
    type: [EventAttachmentEntity],
  })
  attachments?: EventAttachmentEntity[];

  @ApiPropertyOptional({
    description: 'External links',
    type: [Object],
    example: [{ title: 'Registration Form', url: 'https://forms.google.com/...' }],
  })
  links?: Array<{ title: string; url: string; type?: string }>;

  @ApiPropertyOptional({
    description: 'Contact person name',
    example: 'Ms. Sarah Johnson',
  })
  contactName?: string;

  @ApiPropertyOptional({
    description: 'Contact person email',
    example: 'sarah.johnson@school.com',
  })
  contactEmail?: string;

  @ApiPropertyOptional({
    description: 'Contact person phone',
    example: '+1-555-0123',
  })
  contactPhone?: string;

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
    type: EventAnalyticsEntity,
  })
  analytics?: EventAnalyticsEntity;
}

export class EventWithInteractionsEntity extends EventEntity {
  @ApiPropertyOptional({
    description: "User's reaction to this event",
    enum: ReactionType,
    example: ReactionType.Like,
  })
  userReaction?: ReactionType;

  @ApiPropertyOptional({
    description: "User's RSVP status",
    example: 'Attending',
  })
  userRsvp?: 'Attending' | 'NotAttending' | 'Maybe';

  @ApiPropertyOptional({
    description: 'RSVP list',
    type: [EventRsvpEntity],
  })
  rsvpList?: EventRsvpEntity[];

  @ApiPropertyOptional({
    description: 'Recent comments',
    type: [Object],
    example: [
      {
        id: '123e4567-e89b-12d3-a456-426614174000',
        content: 'Excited for this event!',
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

export class PaginatedEventsResponse {
  @ApiProperty({
    description: 'Array of events',
    type: [EventWithInteractionsEntity],
  })
  data: EventWithInteractionsEntity[];

  @ApiProperty({
    description: 'Pagination metadata',
    example: {
      page: 1,
      limit: 10,
      total: 15,
      totalPages: 2,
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
      upcomingCount: 8,
      thisWeekCount: 3,
    },
  })
  meta?: {
    upcomingCount?: number;
    thisWeekCount?: number;
  };
}
