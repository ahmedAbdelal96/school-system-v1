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
  ArrayNotEmpty,
} from 'class-validator';
import { Type } from 'class-transformer';
import {
  AnnouncementType,
  AnnouncementStatus,
  PriorityLevel,
  NotificationChannel,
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

  @ApiPropertyOptional({
    description: 'Target department names',
    example: ['Science', 'Mathematics'],
    type: [String],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  departments?: string[];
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
    description: 'Send immediately',
    example: true,
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  sendImmediately?: boolean = true;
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
    example: 'Schedule.pdf',
  })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional({
    description: 'Alt text for images',
    example: 'School event poster',
  })
  @IsOptional()
  @IsString()
  alt?: string;
}

export class CreateAnnouncementDto {
  @ApiProperty({
    description: 'Announcement type',
    enum: AnnouncementType,
    example: AnnouncementType.Academic,
  })
  @IsEnum(AnnouncementType)
  type: AnnouncementType;

  @ApiProperty({
    description: 'Announcement priority',
    enum: PriorityLevel,
    example: PriorityLevel.Medium,
  })
  @IsEnum(PriorityLevel)
  priority: PriorityLevel;

  @ApiProperty({
    description: 'Announcement title in English',
    example: 'Mid-term Exam Schedule',
  })
  @IsString()
  @IsNotEmpty()
  title: string;

  @ApiPropertyOptional({
    description: 'Announcement title in Arabic',
    example: 'جدول امتحانات الفصل الدراسي الأول',
  })
  @IsOptional()
  @IsString()
  titleAr?: string;

  @ApiProperty({
    description: 'Announcement content/body in English',
    example: 'The mid-term exams will start next Monday...',
  })
  @IsString()
  @IsNotEmpty()
  content: string;

  @ApiPropertyOptional({
    description: 'Announcement content/body in Arabic',
    example: 'ستبدأ امتحانات الفصل الدراسي الأول يوم الاثنين القادم...',
  })
  @IsOptional()
  @IsString()
  contentAr?: string;

  @ApiPropertyOptional({
    description: 'Short summary',
    example: 'Exam schedule for grades 9-12',
  })
  @IsOptional()
  @IsString()
  summary?: string;

  @ApiPropertyOptional({
    description: 'Summary in Arabic',
    example: 'جدول امتحانات للمراحل 9-12',
  })
  @IsOptional()
  @IsString()
  summaryAr?: string;

  @ApiProperty({
    description: 'Target audience configuration',
    type: TargetAudienceDto,
  })
  @ValidateNested()
  @Type(() => TargetAudienceDto)
  targetAudience: TargetAudienceDto;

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
    description: 'Publish date/time (for scheduled publishing)',
    example: '2024-11-20T09:00:00Z',
  })
  @IsOptional()
  @IsDateString()
  publishAt?: string;

  @ApiPropertyOptional({
    description: 'Expiration date/time',
    example: '2024-11-30T23:59:59Z',
  })
  @IsOptional()
  @IsDateString()
  expireAt?: string;

  @ApiPropertyOptional({
    description: 'Auto archive after expiration',
    example: true,
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  autoArchive?: boolean = true;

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
