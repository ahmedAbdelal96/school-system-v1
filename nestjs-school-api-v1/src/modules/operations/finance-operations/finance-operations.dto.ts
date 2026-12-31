import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Length,
  Max,
  Min,
  ArrayMaxSize,
  IsUUID,
  ValidateNested,
} from 'class-validator';

export class MoneyLineDto {
  @IsString()
  @Length(1, 120)
  label!: string;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(999999999.99)
  amount!: number;
}

export class CreateExpenseDto {
  @IsString()
  @Length(1, 80)
  category!: string;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(999999999.99)
  amount!: number;

  @IsString()
  date!: string;

  @IsString()
  @Length(1, 30)
  paymentMethod!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(0, 2000)
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(0, 1000)
  attachmentUrl?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  requiresApproval?: boolean;

  @ApiPropertyOptional({ description: 'Double-click / retry guard' })
  @IsOptional()
  @IsString()
  @Length(8, 120)
  idempotencyKey?: string;
}

export class ReverseFinanceDto {
  @IsString()
  @Length(3, 1000)
  reason!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  date?: string;
}

export class QueryExpensesDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  from?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  to?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  category?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  status?: string;
}

export class UpsertSalaryStructureDto {
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(999999999.99)
  baseSalary!: number;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => MoneyLineDto)
  allowances?: MoneyLineDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => MoneyLineDto)
  deductions?: MoneyLineDto[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(3, 3)
  currency?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class GeneratePayrollRunDto {
  @IsInt()
  @Min(2000)
  @Max(2100)
  year!: number;

  @IsInt()
  @Min(1)
  @Max(12)
  month!: number;

  @ApiPropertyOptional({ description: 'Required to regenerate over manual edits (they are preserved)' })
  @IsOptional()
  @IsBoolean()
  confirmRegenerate?: boolean;
}

export class PatchPayrollItemDto {
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => MoneyLineDto)
  allowances?: MoneyLineDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => MoneyLineDto)
  deductions?: MoneyLineDto[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(0, 2000)
  note?: string;
}

export class PayPayrollRunDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(1, 30)
  paymentMethod?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  date?: string;
}

export class PurchaseItemDto {
  @IsString()
  @Length(1, 255)
  name!: string;

  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0)
  @Max(999999999)
  quantity!: number;

  @IsNumber({ maxDecimalPlaces: 4 })
  @Min(0)
  @Max(999999999.99)
  unitPrice!: number;
}

export class CreateSupplierDto {
  @IsString()
  @Length(1, 255)
  name!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(0, 30)
  phone?: string;
}

export class QuerySuppliersDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(0, 120)
  search?: string;
}

export class CreatePurchaseDto {
  @ApiPropertyOptional({ description: 'Existing supplier chosen from the combobox' })
  @IsOptional()
  @IsUUID()
  supplierId?: string;

  @ApiPropertyOptional({ description: 'Quick-add supplier name when supplierId is absent' })
  @IsOptional()
  @IsString()
  @Length(0, 255)
  supplierName?: string;

  @ApiPropertyOptional({
    description: 'Ignored when items are sent: the server computes the total',
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(999999999.99)
  amount?: number;

  @ApiPropertyOptional({ type: [PurchaseItemDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => PurchaseItemDto)
  items?: PurchaseItemDto[];

  @IsString()
  date!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(0, 2000)
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  status?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(1, 30)
  paymentMethod?: string;

  @ApiPropertyOptional({ description: 'Double-click / retry guard' })
  @IsOptional()
  @IsString()
  @Length(8, 120)
  idempotencyKey?: string;
}

export class PayPurchaseDto {
  @ApiPropertyOptional({ description: 'Partial payment amount; omitted = pay the rest' })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(999999999.99)
  amount?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(1, 30)
  paymentMethod?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  date?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(8, 120)
  idempotencyKey?: string;
}

export class ReturnPurchaseDto {
  @ApiPropertyOptional({ description: 'Returned amount; omitted = return everything left' })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(999999999.99)
  amount?: number;

  @IsString()
  @Length(3, 1000)
  reason!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(1, 30)
  paymentMethod?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  date?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(8, 120)
  idempotencyKey?: string;
}

export class QueryPurchasesDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  from?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  to?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  status?: string;
}

export class QueryIncomeStatementDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  from?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  to?: string;
}
