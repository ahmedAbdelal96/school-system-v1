import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsString,
  IsOptional,
  IsBoolean,
  IsDateString,
  IsObject,
  IsUrl,
  IsUUID,
  MaxLength,
} from 'class-validator';
import {
  NotificationType,
  NotificationPriority,
} from '../../../../shared/constants/notification.enums';

export class CreateNotificationDto {
  @ApiProperty({
    enum: NotificationType,
    description: 'نوع الإشعار',
    example: NotificationType.Academic,
  })
  @IsEnum(NotificationType)
  type: NotificationType;

  @ApiProperty({
    enum: NotificationPriority,
    description: 'أولوية الإشعار',
    example: NotificationPriority.Medium,
    default: NotificationPriority.Medium,
  })
  @IsOptional()
  @IsEnum(NotificationPriority)
  priority?: NotificationPriority = NotificationPriority.Medium;

  @ApiProperty({
    description: 'عنوان الإشعار',
    example: 'تم نشر درجة جديدة',
  })
  @IsString()
  title: string;

  @ApiPropertyOptional({
    description: 'عنوان الإشعار بالعربية',
    example: 'تم نشر درجة جديدة',
  })
  @IsOptional()
  @IsString()
  titleAr?: string;

  @ApiProperty({
    description: 'محتوى الإشعار',
    example: 'تم نشر درجتك في مادة الرياضيات',
  })
  @IsString()
  body: string;

  @ApiPropertyOptional({
    description: 'بيانات إضافية (JSON)',
    example: { gradeId: '123e4567-e89b-12d3-a456-426614174000', score: 95 },
  })
  @IsOptional()
  @IsObject()
  data?: Record<string, any>;

  @ApiPropertyOptional({
    description: 'رابط العمل (للتنقل عند النقر)',
    example: '/grades/123e4567-e89b-12d3-a456-426614174000',
  })
  @IsOptional()
  @IsString()
  actionUrl?: string;

  @ApiPropertyOptional({
    description: 'رابط الصورة',
    example: 'https://example.com/avatar.jpg',
  })
  @IsOptional()
  @IsUrl()
  imageUrl?: string;

  @ApiPropertyOptional({
    description: 'تاريخ الجدولة (للإرسال المؤجل)',
    example: '2025-11-25T10:00:00Z',
  })
  @IsOptional()
  @IsDateString()
  scheduledFor?: string;

  @ApiPropertyOptional({
    description: 'تاريخ الانتهاء',
    example: '2025-12-01T00:00:00Z',
  })
  @IsOptional()
  @IsDateString()
  expiresAt?: string;

  @ApiPropertyOptional({
    description: 'تفعيل الإشعار الدفعي (Push)',
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  sendPushEnabled?: boolean = true;

  @ApiPropertyOptional({
    description: 'تفعيل الإشعار بالبريد الإلكتروني',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  sendEmailEnabled?: boolean = false;

  @ApiPropertyOptional({
    description: 'تفعيل الإشعار برسالة نصية',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  sendSmsEnabled?: boolean = false;
}

export class SendNotificationDto extends CreateNotificationDto {
  @ApiProperty({
    description: 'معرف المستخدم المرسل له الإشعار',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID()
  userId: string;

  @ApiPropertyOptional({
    description: 'Idempotency key to prevent duplicate notification sends on retries',
    example: 'notify-user-123-20260304-001',
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  idempotencyKey?: string;
}

export class BulkSendNotificationDto extends CreateNotificationDto {
  @ApiProperty({
    type: [String],
    description: 'قائمة معرفات المستخدمين المرسل لهم الإشعار',
    example: ['123e4567-e89b-12d3-a456-426614174000', '456e7890-e89b-12d3-a456-426614174001'],
  })
  userIds: string[];

  @ApiPropertyOptional({
    description: 'Idempotency key for bulk send request',
    example: 'notify-bulk-grade-6A-20260304',
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  idempotencyKey?: string;
}
