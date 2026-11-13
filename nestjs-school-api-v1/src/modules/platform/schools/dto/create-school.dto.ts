import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsEmail, IsEnum, IsOptional, IsUrl, MaxLength, Length } from 'class-validator';
import { SchoolStatus, SchoolType } from '@prisma/client';

/**
 * DTO for creating a new school
 */
export class CreateSchoolDto {
  @ApiProperty({
    description: 'School name in English',
    example: 'International School of Cairo',
    maxLength: 255,
  })
  @IsString()
  @MaxLength(255)
  name: string;

  @ApiProperty({
    description: 'School name in Arabic',
    example: 'المدرسة الدولية بالقاهرة',
    maxLength: 255,
  })
  @IsString()
  @MaxLength(255)
  nameAr: string;

  @ApiPropertyOptional({
    description: 'School type',
    enum: SchoolType,
    example: SchoolType.Private,
  })
  @IsOptional()
  @IsEnum(SchoolType)
  type?: SchoolType;

  @ApiPropertyOptional({
    description: 'Address',
    example: '123 Nile St, Cairo, Egypt',
    maxLength: 500,
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  address?: string;

  @ApiPropertyOptional({
    description: 'Phone number',
    example: '+20212345678',
    maxLength: 20,
  })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  phone?: string;

  @ApiPropertyOptional({
    description: 'Country code for phone',
    example: '+966',
    maxLength: 5,
  })
  @IsOptional()
  @IsString()
  @MaxLength(5)
  countryCode?: string;

  @ApiPropertyOptional({
    description: 'Email',
    example: 'info@iscairo.edu.eg',
    maxLength: 255,
  })
  @IsOptional()
  @IsEmail()
  @MaxLength(255)
  email?: string;

  @ApiPropertyOptional({
    description: 'Website',
    example: 'https://iscairo.edu.eg',
    maxLength: 255,
  })
  @IsOptional()
  @IsUrl()
  @MaxLength(255)
  website?: string;

  @ApiPropertyOptional({
    description: 'Currency code (ISO 4217)',
    example: 'SAR',
    default: 'SAR',
    maxLength: 3,
  })
  @IsOptional()
  @IsString()
  @Length(3, 3)
  currency?: string;

  @ApiPropertyOptional({
    description: 'School status',
    enum: SchoolStatus,
    example: SchoolStatus.Active,
  })
  @IsOptional()
  @IsEnum(SchoolStatus)
  status?: SchoolStatus;

  @ApiPropertyOptional({
    description: 'رابط شعار المدرسة (Logo URL)',
    example: 'http://localhost:8000/uploads/schools/logo/logo-uuid-456.png',
  })
  @IsOptional()
  @IsString()
  logo?: string;
}
