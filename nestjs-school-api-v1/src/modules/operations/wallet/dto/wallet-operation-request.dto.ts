import { IsIn, IsNumber, IsOptional, IsString, IsUUID, MaxLength, Min, MinLength, ValidateIf } from 'class-validator';

export class WalletOperationRequestDto {
  @IsIn(['top-up', 'deduct', 'refund']) kind!: 'top-up' | 'deduct' | 'refund';
  @IsUUID() walletId!: string;
  @IsUUID() key!: string;
  @ValidateIf((value) => value.kind !== 'refund') @IsNumber() @Min(0.01) amount?: number;
  @ValidateIf((value) => value.kind === 'refund') @IsUUID() transactionId?: string;
  @ValidateIf((value) => value.kind === 'refund') @IsString() @MinLength(3) @MaxLength(500) reason?: string;
}
