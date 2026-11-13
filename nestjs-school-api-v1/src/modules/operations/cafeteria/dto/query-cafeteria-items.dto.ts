import { ApiPropertyOptional } from '@nestjs/swagger';
import { CafeteriaStatus } from '@prisma/client';
import { IsEnum, IsOptional, IsString, IsUUID, MaxLength, IsInt, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class QueryCafeteriaItemsDto {
  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  search?: string;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  category?: string;

  @ApiPropertyOptional({ enum: CafeteriaStatus, nullable: true })
  @IsOptional()
  @IsEnum(CafeteriaStatus)
  status?: CafeteriaStatus;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  limit?: number;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsUUID()
  schoolId?: string;
}

