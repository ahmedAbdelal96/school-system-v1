import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsEnum, IsBoolean, IsString } from 'class-validator';
import { NotificationType } from '../../../../shared/constants/notification.enums';
import { PaginationQueryDto } from '../../../../common/dto/pagination-query.dto';

export class QueryNotificationsDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    enum: NotificationType,
    description: 'تصفية حسب نوع الإشعار',
  })
  @IsOptional()
  @IsEnum(NotificationType)
  type?: NotificationType;

  @ApiPropertyOptional({
    description: 'تصفية حسب حالة القراءة',
    example: false,
  })
  @IsOptional()
  @IsBoolean()
  isRead?: boolean;

  @ApiPropertyOptional({
    description: 'تصفية حسب حالة الإرسال',
    example: true,
  })
  @IsOptional()
  @IsBoolean()
  isSent?: boolean;

  @ApiPropertyOptional({
    description: 'البحث في العنوان أو المحتوى',
    example: 'درجة جديدة',
  })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({
    description: 'تضمين الإشعارات المجدولة فقط',
    example: true,
  })
  @IsOptional()
  @IsBoolean()
  scheduledOnly?: boolean;

  @ApiPropertyOptional({
    description: 'تضمين الإشعارات المنتهية الصلاحية',
    example: false,
  })
  @IsOptional()
  @IsBoolean()
  includeExpired?: boolean;
}
