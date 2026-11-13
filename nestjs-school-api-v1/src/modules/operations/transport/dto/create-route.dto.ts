import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsOptional, IsUUID, IsNumber, IsBoolean, Min } from 'class-validator';

export class CreateBusRouteDto {
  @ApiProperty({ description: 'اسم الخط', example: 'الخط الأحمر' })
  @IsString()
  name: string;

  @ApiPropertyOptional({ description: 'اسم الخط بالعربية' })
  @IsOptional()
  @IsString()
  nameAr?: string;

  @ApiPropertyOptional({ description: 'معرف الحافلة المخصصة' })
  @IsOptional()
  @IsUUID()
  busId?: string;

  @ApiPropertyOptional({ description: 'وصف الخط' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ description: 'وصف الخط بالعربية' })
  @IsOptional()
  @IsString()
  descriptionAr?: string;

  @ApiPropertyOptional({ description: 'نقطة البداية' })
  @IsOptional()
  @IsString()
  startPoint?: string;

  @ApiPropertyOptional({ description: 'نقطة البداية بالعربية' })
  @IsOptional()
  @IsString()
  startPointAr?: string;

  @ApiPropertyOptional({ description: 'نقطة النهاية' })
  @IsOptional()
  @IsString()
  endPoint?: string;

  @ApiPropertyOptional({ description: 'نقطة النهاية بالعربية' })
  @IsOptional()
  @IsString()
  endPointAr?: string;

  @ApiPropertyOptional({ description: 'الوقت التقديري بالدقائق', example: 30 })
  @IsOptional()
  @IsNumber()
  @Min(1)
  estimatedTime?: number;

  @ApiPropertyOptional({ description: 'حالة الخط', default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateBusRouteDto {
  @ApiPropertyOptional({ description: 'اسم الخط' })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional({ description: 'اسم الخط بالعربية' })
  @IsOptional()
  @IsString()
  nameAr?: string;

  @ApiPropertyOptional({ description: 'معرف الحافلة المخصصة' })
  @IsOptional()
  @IsUUID()
  busId?: string;

  @ApiPropertyOptional({ description: 'وصف الخط' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ description: 'وصف الخط بالعربية' })
  @IsOptional()
  @IsString()
  descriptionAr?: string;

  @ApiPropertyOptional({ description: 'نقطة البداية' })
  @IsOptional()
  @IsString()
  startPoint?: string;

  @ApiPropertyOptional({ description: 'نقطة البداية بالعربية' })
  @IsOptional()
  @IsString()
  startPointAr?: string;

  @ApiPropertyOptional({ description: 'نقطة النهاية' })
  @IsOptional()
  @IsString()
  endPoint?: string;

  @ApiPropertyOptional({ description: 'نقطة النهاية بالعربية' })
  @IsOptional()
  @IsString()
  endPointAr?: string;

  @ApiPropertyOptional({ description: 'الوقت التقديري بالدقائق' })
  @IsOptional()
  @IsNumber()
  @Min(1)
  estimatedTime?: number;

  @ApiPropertyOptional({ description: 'حالة الخط' })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class AssignBusToRouteDto {
  @ApiProperty({ description: 'معرف الحافلة' })
  @IsUUID()
  busId: string;
}
