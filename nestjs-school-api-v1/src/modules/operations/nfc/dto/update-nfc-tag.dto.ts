import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

export class UpdateNfcTagDto {
  @ApiPropertyOptional({ example: 'CARD-2026-0001-ALT' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  tagUid?: string;
}
