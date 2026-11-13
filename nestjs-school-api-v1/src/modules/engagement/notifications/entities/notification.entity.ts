import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  NotificationType,
  NotificationPriority,
} from '../../../../shared/constants/notification.enums';

export class NotificationEntity {
  @ApiProperty({
    description: 'معرف الإشعار الفريد',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  id: string;

  @ApiProperty({
    description: 'معرف المدرسة',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  schoolId: string;

  @ApiProperty({
    description: 'معرف المستخدم',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  userId: string;

  @ApiProperty({
    enum: NotificationType,
    description: 'نوع الإشعار',
    example: NotificationType.Academic,
  })
  type: NotificationType;

  @ApiProperty({
    enum: NotificationPriority,
    description: 'أولوية الإشعار',
    example: NotificationPriority.Medium,
  })
  priority: NotificationPriority;

  @ApiProperty({
    description: 'عنوان الإشعار',
    example: 'تم نشر درجة جديدة',
  })
  title: string;

  @ApiPropertyOptional({
    description: 'عنوان الإشعار بالعربية',
    example: 'تم نشر درجة جديدة',
  })
  titleAr?: string;

  @ApiProperty({
    description: 'محتوى الإشعار',
    example: 'تم نشر درجتك في مادة الرياضيات',
  })
  body: string;

  @ApiPropertyOptional({
    description: 'بيانات إضافية',
  })
  data?: Record<string, any>;

  @ApiProperty({
    description: 'هل تم قراءة الإشعار',
    example: false,
  })
  isRead: boolean;

  @ApiPropertyOptional({
    description: 'تاريخ القراءة',
    example: '2025-11-22T10:30:00Z',
  })
  readAt?: Date;

  @ApiProperty({
    description: 'هل تم إرسال الإشعار',
    example: true,
  })
  isSent: boolean;

  @ApiPropertyOptional({
    description: 'تاريخ الإرسال',
    example: '2025-11-22T10:00:00Z',
  })
  sentAt?: Date;

  @ApiPropertyOptional({
    description: 'تاريخ الجدولة',
    example: '2025-11-25T10:00:00Z',
  })
  scheduledFor?: Date;

  @ApiPropertyOptional({
    description: 'تاريخ الانتهاء',
    example: '2025-12-01T00:00:00Z',
  })
  expiresAt?: Date;

  @ApiPropertyOptional({
    description: 'رابط العمل',
    example: '/grades/123e4567-e89b-12d3-a456-426614174000',
  })
  actionUrl?: string;

  @ApiPropertyOptional({
    description: 'رابط الصورة',
    example: 'https://example.com/image.jpg',
  })
  imageUrl?: string;

  @ApiProperty({
    description: 'تفعيل الإشعار الدفعي',
    example: true,
  })
  sendPushEnabled: boolean;

  @ApiProperty({
    description: 'تفعيل البريد الإلكتروني',
    example: false,
  })
  sendEmailEnabled: boolean;

  @ApiProperty({
    description: 'تفعيل الرسائل النصية',
    example: false,
  })
  sendSmsEnabled: boolean;

  @ApiProperty({
    description: 'تاريخ الإنشاء',
    example: '2025-11-22T10:00:00Z',
  })
  createdAt: Date;

  @ApiProperty({
    description: 'تاريخ آخر تحديث',
    example: '2025-11-22T10:00:00Z',
  })
  updatedAt: Date;

  @ApiPropertyOptional({
    description: 'بيانات المستخدم (عند الطلب)',
  })
  user?: {
    id: string;
    fullName: string;
    nameAr?: string;
    avatar?: string;
  };
}

export class PaginatedNotificationsResponse {
  @ApiProperty({
    type: [NotificationEntity],
    description: 'قائمة الإشعارات',
  })
  data: NotificationEntity[];

  @ApiProperty({
    description: 'الصفحة الحالية',
    example: 1,
  })
  page: number;

  @ApiProperty({
    description: 'عدد العناصر في الصفحة',
    example: 10,
  })
  limit: number;

  @ApiProperty({
    description: 'إجمالي عدد الصفحات',
    example: 5,
  })
  totalPages: number;

  @ApiProperty({
    description: 'إجمالي عدد العناصر',
    example: 50,
  })
  totalItems: number;

  @ApiProperty({
    description: 'عدد الإشعارات غير المقروءة',
    example: 3,
  })
  unreadCount: number;
}
