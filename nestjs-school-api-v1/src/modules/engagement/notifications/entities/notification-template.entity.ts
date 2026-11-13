import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { NotificationType } from '../../../../shared/constants/notification.enums';

export class NotificationTemplateEntity {
  @ApiProperty({
    description: 'معرف القالب الفريد',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  id: string;

  @ApiPropertyOptional({
    description: 'معرف المدرسة (null للقوالب العامة)',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  schoolId?: string;

  @ApiProperty({
    enum: NotificationType,
    description: 'نوع الإشعار الذي ينطبق عليه القالب',
    example: 'Academic',
  })
  type: NotificationType;

  @ApiProperty({
    description: 'عنوان القالب بالإنجليزية',
    example: 'New Grade Available',
  })
  titleEn: string;

  @ApiProperty({
    description: 'عنوان القالب بالعربية',
    example: 'درجة جديدة متاحة',
  })
  titleAr: string;

  @ApiProperty({
    description: 'محتوى القالب بالإنجليزية',
    example: 'Your grade for {{subjectName}} has been posted: {{grade}}',
  })
  bodyEn: string;

  @ApiProperty({
    description: 'محتوى القالب بالعربية',
    example: 'تم نشر درجتك في مادة {{subjectName}}: {{grade}}',
  })
  bodyAr: string;

  @ApiProperty({
    type: [String],
    description: 'المتغيرات المتاحة في القالب',
    example: ['studentName', 'subjectName', 'grade'],
  })
  variables: string[];

  @ApiProperty({
    description: 'هل القالب مفعل',
    example: true,
  })
  isActive: boolean;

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
}

export class PaginatedNotificationTemplatesResponse {
  @ApiProperty({
    type: [NotificationTemplateEntity],
    description: 'قائمة قوالب الإشعارات',
  })
  data: NotificationTemplateEntity[];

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
}
