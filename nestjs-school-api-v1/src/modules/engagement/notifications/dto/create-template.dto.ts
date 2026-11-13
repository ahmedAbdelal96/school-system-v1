import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsString, IsOptional, IsBoolean, IsArray } from 'class-validator';
import { NotificationType } from '../../../../shared/constants/notification.enums';

export class CreateNotificationTemplateDto {
  @ApiProperty({
    enum: NotificationType,
    description: 'نوع الإشعار الذي ينطبق عليه القالب',
    example: 'Academic',
  })
  @IsEnum(NotificationType)
  type: NotificationType;

  @ApiProperty({
    description: 'عنوان القالب بالإنجليزية',
    example: 'New Grade Available',
  })
  @IsString()
  titleEn: string;

  @ApiProperty({
    description: 'عنوان القالب بالعربية',
    example: 'درجة جديدة متاحة',
  })
  @IsString()
  titleAr: string;

  @ApiProperty({
    description: 'محتوى القالب بالإنجليزية',
    example: 'Your grade for {{subjectName}} has been posted: {{grade}}',
  })
  @IsString()
  bodyEn: string;

  @ApiProperty({
    description: 'محتوى القالب بالعربية',
    example: 'تم نشر درجتك في مادة {{subjectName}}: {{grade}}',
  })
  @IsString()
  bodyAr: string;

  @ApiPropertyOptional({
    type: [String],
    description: 'المتغيرات المتاحة في القالب',
    example: ['studentName', 'subjectName', 'grade', 'date'],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  variables?: string[];

  @ApiPropertyOptional({
    description: 'هل القالب مفعل',
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean = true;
}

export class UpdateNotificationTemplateDto {
  @ApiPropertyOptional({
    enum: NotificationType,
    description: 'نوع الإشعار الذي ينطبق عليه القالب',
  })
  @IsOptional()
  @IsEnum(NotificationType)
  type?: NotificationType;

  @ApiPropertyOptional({
    description: 'عنوان القالب بالإنجليزية',
  })
  @IsOptional()
  @IsString()
  titleEn?: string;

  @ApiPropertyOptional({
    description: 'عنوان القالب بالعربية',
  })
  @IsOptional()
  @IsString()
  titleAr?: string;

  @ApiPropertyOptional({
    description: 'محتوى القالب بالإنجليزية',
  })
  @IsOptional()
  @IsString()
  bodyEn?: string;

  @ApiPropertyOptional({
    description: 'محتوى القالب بالعربية',
  })
  @IsOptional()
  @IsString()
  bodyAr?: string;

  @ApiPropertyOptional({
    type: [String],
    description: 'المتغيرات المتاحة في القالب',
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  variables?: string[];

  @ApiPropertyOptional({
    description: 'هل القالب مفعل',
  })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
