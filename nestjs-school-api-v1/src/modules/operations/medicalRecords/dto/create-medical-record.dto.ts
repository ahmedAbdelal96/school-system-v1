import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsOptional, IsUUID, IsDateString } from 'class-validator';

export class CreateMedicalRecordDto {
  @ApiProperty({
    description: 'معرف الطالب',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID()
  studentId: string;

  @ApiProperty({
    description: 'التشخيص الطبي',
    example: 'Common Cold',
  })
  @IsString()
  diagnosis: string;

  @ApiPropertyOptional({
    description: 'العلاج المقترح',
    example: 'Rest and hydration, take acetaminophen for fever',
  })
  @IsOptional()
  @IsString()
  treatment?: string;

  @ApiPropertyOptional({
    description: 'اسم الطبيب المعالج',
    example: 'Dr. Sarah Ahmed',
  })
  @IsOptional()
  @IsString()
  doctorName?: string;

  @ApiPropertyOptional({
    description: 'اسم الطبيب بالعربية',
    example: 'د. سارة أحمد',
  })
  @IsOptional()
  @IsString()
  doctorNameAr?: string;

  @ApiPropertyOptional({
    description: 'تاريخ الزيارة الطبية',
    example: '2025-11-22',
  })
  @IsOptional()
  @IsDateString()
  date?: string;
}

export class UpdateMedicalRecordDto {
  @ApiPropertyOptional({
    description: 'التشخيص الطبي',
    example: 'Common Cold',
  })
  @IsOptional()
  @IsString()
  diagnosis?: string;

  @ApiPropertyOptional({
    description: 'العلاج المقترح',
    example: 'Rest and hydration, take acetaminophen for fever',
  })
  @IsOptional()
  @IsString()
  treatment?: string;

  @ApiPropertyOptional({
    description: 'اسم الطبيب المعالج',
    example: 'Dr. Sarah Ahmed',
  })
  @IsOptional()
  @IsString()
  doctorName?: string;

  @ApiPropertyOptional({
    description: 'اسم الطبيب بالعربية',
    example: 'د. سارة أحمد',
  })
  @IsOptional()
  @IsString()
  doctorNameAr?: string;

  @ApiPropertyOptional({
    description: 'تاريخ الزيارة الطبية',
    example: '2025-11-22',
  })
  @IsOptional()
  @IsDateString()
  date?: string;
}
