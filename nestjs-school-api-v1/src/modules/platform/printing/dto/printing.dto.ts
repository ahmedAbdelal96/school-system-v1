import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

/**
 * DTOs for unified printing + government export (طباعة ومخرجات حكومية).
 * schoolId is never taken from the body: it always comes from the
 * authenticated school context (CurrentSchool). Shapes follow the
 * frontend contract literally.
 */

export class PrintSignatureDto {
  @ApiProperty({ description: 'Signature role (المسمى)', example: 'مدير المدرسة' })
  @IsString()
  @MaxLength(100)
  role: string;

  @ApiProperty({ description: 'Signer name (الاسم)', example: 'أحمد محمد' })
  @IsString()
  @MaxLength(150)
  name: string;
}

export class SchoolIdentityFieldsDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(255) name?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(255) nameAr?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(500) logo?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(500) address?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(20) phone?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(100) email?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(255) website?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(5) countryCode?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(3) currency?: string;
}

export class PrintSettingsFieldsDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(100) licenseNumber?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(500) footerNote?: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() showPrintedBy?: boolean;

  @ApiPropertyOptional({ type: [PrintSignatureDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => PrintSignatureDto)
  signatures?: PrintSignatureDto[];
}

/**
 * Identity update accepts the nested GET shape ({school, settings})
 * and flat fields, so the settings screen can send either.
 */
export class UpdatePrintIdentityDto extends SchoolIdentityFieldsDto {
  @ApiPropertyOptional({ type: SchoolIdentityFieldsDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => SchoolIdentityFieldsDto)
  school?: SchoolIdentityFieldsDto;

  @ApiPropertyOptional({ type: PrintSettingsFieldsDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => PrintSettingsFieldsDto)
  settings?: PrintSettingsFieldsDto;

  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(100) licenseNumber?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(500) footerNote?: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() showPrintedBy?: boolean;

  @ApiPropertyOptional({ type: [PrintSignatureDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => PrintSignatureDto)
  signatures?: PrintSignatureDto[];
}

export class CreatePrintLogDto {
  @ApiProperty({ description: 'Document type', example: 'certificate' })
  @IsString()
  @MaxLength(80)
  documentType: string;

  @ApiPropertyOptional({ description: 'Printed record id/reference' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  referenceId?: string;

  @ApiPropertyOptional({ description: 'Document title' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  title?: string;

  @ApiPropertyOptional({ description: 'Copies printed', default: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1000)
  copies?: number;
}

export class QueryPrintLogDto {
  @ApiPropertyOptional({ description: 'Filter by document type' })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  documentType?: string;

  @ApiPropertyOptional({ description: 'Max rows (default 100, max 500)' })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(500)
  limit?: number;
}

export class GovColumnDto {
  @ApiProperty({ description: 'Column key', example: 'nationalId' })
  @IsString()
  @MaxLength(50)
  key: string;

  @ApiProperty({ description: 'Column label (عنوان العمود)' })
  @IsString()
  @MaxLength(100)
  label: string;

  @ApiProperty({ description: 'Include this column' })
  @IsBoolean()
  enabled: boolean;
}

export class UpdateGovColumnsDto {
  @ApiProperty({
    description: 'Template key',
    enum: ['noor-students', 'noor-grades', 'emis-students', 'emis-results'],
  })
  @IsString()
  @IsIn(['noor-students', 'noor-grades', 'emis-students', 'emis-results'])
  template: string;

  @ApiProperty({ type: [GovColumnDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => GovColumnDto)
  columns: GovColumnDto[];
}

export class GovExportDto {
  @ApiProperty({
    description: 'Template key',
    enum: ['noor-students', 'noor-grades', 'emis-students', 'emis-results'],
  })
  @IsString()
  @IsIn(['noor-students', 'noor-grades', 'emis-students', 'emis-results'])
  template: string;

  @ApiPropertyOptional() @IsOptional() @IsUUID() academicYearId?: string;
  @ApiPropertyOptional() @IsOptional() @IsUUID() termId?: string;
  @ApiPropertyOptional() @IsOptional() @IsUUID() classId?: string;
  @ApiPropertyOptional() @IsOptional() @IsUUID() gradeLevelId?: string;

  @ApiPropertyOptional({
    description: 'Export even though data is missing (only after the admin saw the missing list)',
  })
  @IsOptional()
  @IsBoolean()
  confirmMissing?: boolean;
}
