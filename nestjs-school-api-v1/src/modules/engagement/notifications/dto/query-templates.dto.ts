import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsEnum, IsBoolean, IsString } from 'class-validator';
import { NotificationType } from '../../../../shared/constants/notification.enums';
import { PaginationQueryDto } from '../../../../common/dto/pagination-query.dto';

export class QueryNotificationTemplatesDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    enum: NotificationType,
    description: 'تصفية حسب نوع الإشعار',
  })
  @IsOptional()
  @IsEnum(NotificationType)
  type?: NotificationType;

  @ApiPropertyOptional({
    description: 'البحث في العنوان أو المحتوى',
    example: 'grade',
  })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({
    description: 'تصفية حسب الحالة',
    example: true,
  })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({
    description: 'تضمين القوالب العامة فقط',
    example: true,
  })
  @IsOptional()
  @IsBoolean()
  systemOnly?: boolean;

  @ApiPropertyOptional({
    description: 'تضمين قوالب المدرسة فقط',
    example: true,
  })
  @IsOptional()
  @IsBoolean()
  schoolOnly?: boolean;
}
