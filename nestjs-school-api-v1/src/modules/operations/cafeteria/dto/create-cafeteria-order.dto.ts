import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsArray, IsInt, IsOptional, IsString, IsUUID, MaxLength, Min, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';

export class CafeteriaOrderItemInputDto {
  @ApiProperty()
  @IsUUID()
  itemId!: string;

  @ApiProperty()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  quantity!: number;
}

export class CreateCafeteriaOrderDto {
  @ApiProperty()
  @IsUUID()
  studentId!: string;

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

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}
