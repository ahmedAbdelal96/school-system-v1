import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  IsEnum,
  IsDateString,
  IsBoolean,
  IsUUID,
  IsArray,
  IsObject,
  ValidateNested,
  IsNumber,
  Min,
  Max,
} from 'class-validator';
import { Type } from 'class-transformer';
import {
  EventType,
  EventStatus,
  PriorityLevel,
  NotificationChannel,
  RecurrenceType,
} from '../../../../shared/constants/announcement-event.enums';

class TargetAudienceDto {
  @ApiPropertyOptional({
    description: 'Target user roles',
    example: ['Teacher', 'Student'],
    type: [String],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  roles?: string[];

  @ApiPropertyOptional({
    description: 'Target class IDs',
    example: ['123e4567-e89b-12d3-a456-426614174000'],
    type: [String],
  })
  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  classes?: string[];

  @ApiPropertyOptional({
    description: 'Target student IDs',
    example: ['123e4567-e89b-12d3-a456-426614174000'],
    type: [String],
  })
  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  students?: string[];

  @ApiPropertyOptional({
    description: 'Target parent IDs',
    example: ['123e4567-e89b-12d3-a456-426614174000'],
    type: [String],
  })
  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  parents?: string[];
}

class EventScheduleDto {
  @ApiProperty({
    description: 'Event start date and time',
    example: '2024-11-25T14:00:00Z',
  })
  @IsDateString()
  startDate: string;

  @ApiProperty({
    description: 'Event end date and time',
    example: '2024-11-25T16:00:00Z',
  })
  @IsDateString()
  endDate: string;

  @ApiPropertyOptional({
    description: 'Event timezone',
    example: 'Asia/Riyadh',
  })
  @IsOptional()
  @IsString()
  timezone?: string = 'UTC';
}

class RecurrenceDto {
  @ApiPropertyOptional({
    description: 'Recurrence type',
    enum: RecurrenceType,
    example: RecurrenceType.Weekly,
    default: RecurrenceType.None,
  })
  @IsOptional()
  @IsEnum(RecurrenceType)
  type?: RecurrenceType = RecurrenceType.None;

  @ApiPropertyOptional({
    description: 'Recurrence interval',
    example: 1,
    minimum: 1,
  })
  @IsOptional()
  @IsNumber()
  @Min(1)
  interval?: number = 1;

  @ApiPropertyOptional({
    description: 'Days of week for weekly recurrence',
    example: ['Monday', 'Wednesday'],
    type: [String],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  daysOfWeek?: string[];

  @ApiPropertyOptional({
    description: 'Day of month for monthly recurrence',
    example: 15,
    minimum: 1,
    maximum: 31,
  })
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(31)
  dayOfMonth?: number;

  @ApiPropertyOptional({
    description: 'Recurrence end date',
    example: '2024-12-31',
  })
  @IsOptional()
  @IsDateString()
  endDate?: string;
}

class EventLocationDto {
  @ApiPropertyOptional({
    description: 'Venue name',
    example: 'School Auditorium',
  })
  @IsOptional()
  @IsString()
  venue?: string;

  @ApiPropertyOptional({
    description: 'Room number',
    example: 'Room 101',
  })
  @IsOptional()
  @IsString()
  room?: string;

  @ApiPropertyOptional({
    description: 'Location address',
    example: '123 School Street, City, Country',
  })
  @IsOptional()
  @IsString()
  address?: string;

  @ApiPropertyOptional({
    description: 'Google Maps link',
    example: 'https://maps.google.com/?q=...',
  })
  @IsOptional()
  @IsString()
  mapsLink?: string;
}

class NotificationSettingsDto {
  @ApiPropertyOptional({
    description: 'Enable notifications',
    example: true,
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  enabled?: boolean = true;

  @ApiPropertyOptional({
    description: 'Notification channels',
    example: [NotificationChannel.Push, NotificationChannel.Email],
    enum: NotificationChannel,
    type: [String],
  })
  @IsOptional()
  @IsArray()
  @IsEnum(NotificationChannel, { each: true })
  channels?: NotificationChannel[];

  @ApiPropertyOptional({
    description: 'Reminder before event (hours)',
    example: 24,
    minimum: 0,
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  reminderBefore?: number = 24;
}

class AttachmentDto {
  @ApiProperty({
    description: 'Attachment type',
    example: 'Image',
    enum: ['Image', 'Document', 'Video', 'Link'],
  })
  @IsString()
  type: 'Image' | 'Document' | 'Video' | 'Link';

  @ApiProperty({
    description: 'Attachment URL',
    example: 'https://storage.example.com/file.pdf',
  })
  @IsString()
  url: string;

  @ApiPropertyOptional({
    description: 'Attachment name/title',
    example: 'Event poster.pdf',
  })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional({
    description: 'Alt text for images',
    example: 'Sports day poster',
  })
  @IsOptional()
  @IsString()
  alt?: string;
}

export class CreateEventDto {
  @ApiProperty({
    description: 'Event type',
    enum: EventType,
    example: EventType.SchoolEvent,
  })
  @IsEnum(EventType)
  type: EventType;

  @ApiProperty({
    description: 'Event priority',
    enum: PriorityLevel,
    example: PriorityLevel.Medium,
  })
  @IsEnum(PriorityLevel)
  priority: PriorityLevel;

  @ApiProperty({
    description: 'Event title in English',
    example: 'Parent-Teacher Meeting',
  })
  @IsString()
  @IsNotEmpty()
  title: string;

  @ApiPropertyOptional({
    description: 'Event title in Arabic',
    example: 'اجتماع أولياء الأمور',
  })
  @IsOptional()
  @IsString()
  titleAr?: string;

  @ApiProperty({
    description: 'Event description in English',
    example: 'Quarterly parent-teacher meeting to discuss student progress...',
  })
  @IsString()
  @IsNotEmpty()
  description: string;

  @ApiPropertyOptional({
    description: 'Event description in Arabic',
    example: 'اجتماع أولياء الأمور ربع السنوي لمناقشة تقدم الطلاب...',
  })
  @IsOptional()
  @IsString()
  descriptionAr?: string;

  @ApiPropertyOptional({
    description: 'Short summary',
    example: 'Discuss Q3 academic performance',
  })
  @IsOptional()
  @IsString()
  summary?: string;

  @ApiProperty({
    description: 'Event schedule',
    type: EventScheduleDto,
  })
  @ValidateNested()
  @Type(() => EventScheduleDto)
  schedule: EventScheduleDto;

  @ApiPropertyOptional({
    description: 'Event location details',
    type: EventLocationDto,
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => EventLocationDto)
  location?: EventLocationDto;

  @ApiPropertyOptional({
    description: 'Recurrence settings',
    type: RecurrenceDto,
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => RecurrenceDto)
  recurrence?: RecurrenceDto;

  @ApiProperty({
    description: 'Target audience configuration',
    type: TargetAudienceDto,
  })
  @ValidateNested()
  @Type(() => TargetAudienceDto)
  targetAudience: TargetAudienceDto;

  @ApiPropertyOptional({
    description: 'Maximum number of attendees',
    example: 100,
    minimum: 1,
  })
  @IsOptional()
  @IsNumber()
  @Min(1)
  maxAttendees?: number;

  @ApiPropertyOptional({
    description: 'Require RSVP',
    example: true,
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  requireRsvp?: boolean = false;

  @ApiPropertyOptional({
    description: 'RSVP deadline',
    example: '2024-11-20T23:59:59Z',
  })
  @IsOptional()
  @IsDateString()
  rsvpDeadline?: string;

  @ApiPropertyOptional({
    description: 'Notification settings',
    type: NotificationSettingsDto,
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => NotificationSettingsDto)
  notifications?: NotificationSettingsDto;

  @ApiPropertyOptional({
    description: 'Attachments',
    type: [AttachmentDto],
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AttachmentDto)
  attachments?: AttachmentDto[];

  @ApiPropertyOptional({
    description: 'External links',
    example: [{ title: 'Registration Form', url: 'https://forms.google.com/...' }],
    type: [Object],
  })
  @IsOptional()
  @IsArray()
  links?: Array<{ title: string; url: string; type?: string }>;

  @ApiPropertyOptional({
    description: 'Contact person name',
    example: 'Ms. Sarah Johnson',
  })
  @IsOptional()
  @IsString()
  contactName?: string;

  @ApiPropertyOptional({
    description: 'Contact person email',
    example: 'sarah.johnson@school.com',
  })
  @IsOptional()
  @IsString()
  contactEmail?: string;

  @ApiPropertyOptional({
    description: 'Contact person phone',
    example: '+1-555-0123',
  })
  @IsOptional()
  @IsString()
  contactPhone?: string;

  @ApiPropertyOptional({
    description: 'Allow comments',
    example: true,
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  allowComments?: boolean = true;

  @ApiPropertyOptional({
    description: 'Require comment moderation',
    example: false,
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  requireCommentModeration?: boolean = false;

  @ApiPropertyOptional({
    description: 'Allow reactions',
    example: true,
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  allowReactions?: boolean = true;

  @ApiPropertyOptional({
    description: 'Is this a draft',
    example: false,
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  isDraft?: boolean = false;
}
