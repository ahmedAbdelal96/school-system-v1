import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { NFC_TAG_STATUSES, NfcTagStatus } from '../dto';

export class NfcTagEntity {
  @ApiProperty()
  id!: string;

  @ApiPropertyOptional()
  schoolId?: string | null;

  @ApiPropertyOptional()
  studentId?: string | null;

  @ApiPropertyOptional()
  previousStudentId?: string | null;

  @ApiProperty()
  tagUid!: string;

  @ApiProperty({ enum: NFC_TAG_STATUSES })
  status!: NfcTagStatus;

  @ApiPropertyOptional()
  issuedAt?: string | null;

  @ApiPropertyOptional()
  assignedAt?: string | null;

  @ApiPropertyOptional()
  activatedAt?: string | null;

  @ApiPropertyOptional()
  deactivatedAt?: string | null;

  @ApiPropertyOptional()
  brokenAt?: string | null;

  @ApiPropertyOptional()
  lostAt?: string | null;

  @ApiPropertyOptional()
  stolenAt?: string | null;

  @ApiPropertyOptional()
  replacedAt?: string | null;

  @ApiPropertyOptional()
  replacedByTagId?: string | null;

  @ApiPropertyOptional()
  createdAt?: string | null;

  @ApiPropertyOptional()
  updatedAt?: string | null;
}

export class NfcTagReplacementResponseEntity {
  @ApiProperty({ type: NfcTagEntity })
  oldTag!: NfcTagEntity;

  @ApiProperty({ type: NfcTagEntity })
  newTag!: NfcTagEntity;
}
