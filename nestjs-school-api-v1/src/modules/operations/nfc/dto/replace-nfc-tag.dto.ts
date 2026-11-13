import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength } from 'class-validator';

export class ReplaceNfcTagDto {
  @ApiProperty({ example: 'CARD-2026-0002' })
  @IsString()
  @MaxLength(100)
  newTagUid!: string;
}
