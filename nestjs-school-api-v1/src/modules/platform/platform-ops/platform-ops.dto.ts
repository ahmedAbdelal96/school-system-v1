import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class PlanDto {
  @IsString()
  @MaxLength(50)
  code: string;

  @IsString()
  @MaxLength(120)
  nameAr: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  nameEn?: string;

  @IsOptional()
  @IsString()
  descriptionAr?: string;

  /** null / omitted = unlimited. */
  @IsOptional()
  @IsInt()
  @Min(0)
  maxStudents?: number | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  maxUsers?: number | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  maxMessagesMonthly?: number | null;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  modules?: string[];

  /** Set by the platform owner only; null = not priced yet. */
  @IsOptional()
  @IsNumber()
  @Min(0)
  priceMonthly?: number | null;

  @IsOptional()
  @IsNumber()
  @Min(0)
  priceYearly?: number | null;

  @IsOptional()
  @IsString()
  @MaxLength(3)
  currency?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsInt()
  sortOrder?: number;
}

export class UpdatePlanDto {
  @IsOptional()
  @IsString()
  @MaxLength(50)
  code?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  nameAr?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  nameEn?: string;

  @IsOptional()
  @IsString()
  descriptionAr?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  maxStudents?: number | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  maxUsers?: number | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  maxMessagesMonthly?: number | null;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  modules?: string[];

  @IsOptional()
  @IsNumber()
  @Min(0)
  priceMonthly?: number | null;

  @IsOptional()
  @IsNumber()
  @Min(0)
  priceYearly?: number | null;

  @IsOptional()
  @IsString()
  @MaxLength(3)
  currency?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsInt()
  sortOrder?: number;
}

export class AssignSubscriptionDto {
  @IsUUID()
  planId: string;

  @IsIn(['trial', 'active'])
  mode: 'trial' | 'active';

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(365)
  trialDays?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(60)
  periodMonths?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(90)
  graceDays?: number;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class ExtendTrialDto {
  @IsInt()
  @Min(1)
  @Max(365)
  days: number;
}

export class ActivateSubscriptionDto {
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(60)
  periodMonths?: number;
}
