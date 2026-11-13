import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  PartnerAudience,
  PartnerBenefitModel,
  PartnerFinancialDirection,
  PartnerOfferStatus,
  PartnerRedemptionChannel,
  PartnerSettlementStatus,
} from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class CreatePartnerDto {
  @ApiProperty() @IsString() @MinLength(2) @MaxLength(255) businessName: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(255) legalName?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(255) displayName?: string;
  @ApiProperty() @IsString() @MinLength(2) @MaxLength(100) businessType: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(255) primaryContactName?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(255) contactEmail?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(50) contactPhone?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(5000) description?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(5000) address?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(255) website?: string;
}

export class UpdatePartnerDto extends CreatePartnerDto {}

export class TransitionPartnerDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(1000) reason?: string;
}

export class CreateOfferDto {
  @ApiProperty() @IsString() @MinLength(2) @MaxLength(255) title: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(255) titleAr?: string;
  @ApiProperty() @IsString() @MinLength(2) @MaxLength(10000) description: string;
  @ApiProperty({ enum: PartnerBenefitModel })
  @IsEnum(PartnerBenefitModel)
  benefitModel: PartnerBenefitModel;
  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  benefitValue?: number;
  @ApiProperty({ enum: PartnerFinancialDirection })
  @IsEnum(PartnerFinancialDirection)
  financialDirection: PartnerFinancialDirection;
  @ApiProperty() @IsDateString() validFrom: string;
  @ApiProperty() @IsDateString() validUntil: string;
  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1000000)
  maxRedemptions?: number;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(5000) termsConditions?: string;
}

export class UpdateOfferDto extends CreateOfferDto {}

export class RedemptionDto {
  @ApiProperty({ enum: PartnerAudience }) @IsEnum(PartnerAudience) audience: PartnerAudience;
  @ApiProperty() @IsUUID() subjectId: string;
  @ApiProperty() @IsString() @MinLength(8) @MaxLength(120) idempotencyKey: string;
  @ApiPropertyOptional({ enum: PartnerRedemptionChannel })
  @IsOptional()
  @IsEnum(PartnerRedemptionChannel)
  channel?: PartnerRedemptionChannel;
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsNumber() @Min(0) grossAmount?: number;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(1000) notes?: string;
}

export class ReverseRedemptionDto {
  @ApiProperty() @IsString() @MinLength(3) @MaxLength(1000) reason: string;
}

export class SettlementCalculationDto {
  @ApiProperty() @IsUUID() partnerId: string;
  @ApiProperty({ enum: PartnerFinancialDirection })
  @IsEnum(PartnerFinancialDirection)
  direction: PartnerFinancialDirection;
  @ApiProperty() @IsDateString() periodStart: string;
  @ApiProperty() @IsDateString() periodEnd: string;
}

export class SettlementPaymentDto {
  @ApiProperty() @IsString() @MinLength(2) @MaxLength(255) paymentReference: string;
}

export class SettlementReversalDto {
  @ApiProperty({ description: 'Reason for reversing the settlement payment' })
  @IsString()
  @MinLength(3)
  @MaxLength(1000)
  reason: string;
}

export class LinkPartnerAccountDto {
  @ApiProperty({ description: 'Existing school-scoped user with the Partner role' })
  @IsUUID()
  userId: string;
}

export class PartnerSelfListQueryDto {
  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @ApiPropertyOptional({ default: 20, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 20;

  @ApiPropertyOptional({ enum: PartnerOfferStatus })
  @IsOptional()
  @IsEnum(PartnerOfferStatus)
  offerStatus?: PartnerOfferStatus;

  @ApiPropertyOptional({ enum: PartnerSettlementStatus })
  @IsOptional()
  @IsEnum(PartnerSettlementStatus)
  settlementStatus?: PartnerSettlementStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  offerId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  dateFrom?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  dateTo?: string;
}

export class PartnerSelfRedemptionDto extends RedemptionDto {
  @ApiProperty()
  @IsUUID()
  offerId: string;
}
