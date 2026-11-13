import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { NFC_TAG_STATUSES, NfcTagStatus } from './nfc.constants';

export class QueryNfcTagsDto {
  @ApiPropertyOptional({ enum: NFC_TAG_STATUSES })
  @IsOptional()
  @IsIn(NFC_TAG_STATUSES)
  status?: NfcTagStatus;

  @ApiPropertyOptional({ description: 'Filter by student ID' })
  @IsOptional()
  @IsUUID()
  studentId?: string;

  @ApiPropertyOptional({ description: 'Search by tag UID' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;
}
