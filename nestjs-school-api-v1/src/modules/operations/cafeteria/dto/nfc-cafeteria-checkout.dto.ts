import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsArray, IsOptional, IsString, IsUUID, MaxLength, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { CafeteriaOrderItemInputDto } from './create-cafeteria-order.dto';

export class NfcCafeteriaCheckoutDto {
  @ApiProperty()
  @IsUUID()
  eventId!: string;

  @ApiProperty({ type: [CafeteriaOrderItemInputDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CafeteriaOrderItemInputDto)
  items!: CafeteriaOrderItemInputDto[];

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  idempotencyKey?: string;
}
