import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength } from 'class-validator';

export class CreateNfcTagDto {
  @ApiProperty({ example: 'CARD-2026-0001' })
  @IsString()
  @MaxLength(100)
  tagUid!: string;
}
