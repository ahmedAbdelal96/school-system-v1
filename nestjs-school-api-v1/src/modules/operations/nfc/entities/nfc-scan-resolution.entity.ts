import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { DeviceEventEntity } from '../../devices/entities';
import { NfcTagEntity } from './nfc-tag.entity';

export class NfcScanStudentSummaryEntity {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  schoolId!: string;

  @ApiProperty()
  userId!: string;

  @ApiProperty()
  gradeLevelId!: string | null;

  @ApiPropertyOptional()
  classId?: string | null;

  @ApiProperty()
  status!: string;
}

export class NfcScanResolutionEntity {
  @ApiProperty({ type: DeviceEventEntity })
  event!: DeviceEventEntity;

  @ApiPropertyOptional({ type: NfcTagEntity })
  tag?: NfcTagEntity | null;

  @ApiPropertyOptional({ type: NfcScanStudentSummaryEntity })
  student?: NfcScanStudentSummaryEntity | null;

  @ApiProperty()
  status!: string;

  @ApiPropertyOptional()
  errorReason?: string | null;
}
