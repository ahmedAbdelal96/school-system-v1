import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

/**
 * Tax settings DTO (إعدادات الضريبة لكل مدرسة). schoolId never comes
 * from the body. Shapes follow the frontend contract literally:
 * {country, vatNumber, vatRate, saudiTreatment, nonSaudiTreatment,
 *  eta:{sellerTaxId, sellerNameAr, activityCode, branchCode, enabled}}
 */

export class EtaSettingsDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(50) sellerTaxId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(255) sellerNameAr?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(50) activityCode?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(50) branchCode?: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() enabled?: boolean;
}

export class UpdateTaxSettingsDto {
  @ApiProperty({ enum: ['SA', 'EG', 'OTHER'] })
  @IsIn(['SA', 'EG', 'OTHER'])
  country: 'SA' | 'EG' | 'OTHER';

  @ApiPropertyOptional({ description: 'VAT registration number (Saudi: 15 digits)' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  vatNumber?: string;

  @ApiProperty({ example: 15, description: 'Standard VAT rate percent' })
  @IsNumber()
  @Min(0)
  @Max(100)
  vatRate: number;

  @ApiProperty({ enum: ['exempt', 'zero', 'standard'] })
  @IsIn(['exempt', 'zero', 'standard'])
  saudiTreatment: 'exempt' | 'zero' | 'standard';

  @ApiProperty({ enum: ['exempt', 'zero', 'standard'] })
  @IsIn(['exempt', 'zero', 'standard'])
  nonSaudiTreatment: 'exempt' | 'zero' | 'standard';

  @ApiPropertyOptional({ type: EtaSettingsDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => EtaSettingsDto)
  eta?: EtaSettingsDto;
}
