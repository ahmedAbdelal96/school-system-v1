import { ApiProperty } from '@nestjs/swagger';
import { NfcTagEntity } from './nfc-tag.entity';

export class NfcCardLifecycleEventEntity {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  schoolId!: string;

  @ApiProperty()
  tagId!: string;

  @ApiProperty({ nullable: true })
  studentId!: string | null;

  @ApiProperty({ nullable: true })
  previousTagId!: string | null;

  @ApiProperty({ nullable: true })
  newTagId!: string | null;

  @ApiProperty()
  eventType!: string;

  @ApiProperty()
  eventAt!: string;

  @ApiProperty({ nullable: true })
  reason!: string | null;

  @ApiProperty({ nullable: true })
  metadata!: Record<string, unknown> | null;

  @ApiProperty({ nullable: true })
  createdBy!: string | null;

  @ApiProperty()
  createdAt!: string;
}

export class NfcCurrentCardEntity extends NfcTagEntity {}

export class NfcCardHistoryResponseEntity {
  @ApiProperty({ type: () => [NfcCardLifecycleEventEntity] })
  items!: NfcCardLifecycleEventEntity[];

  @ApiProperty()
  total!: number;

  @ApiProperty()
  page!: number;

  @ApiProperty()
  limit!: number;

  @ApiProperty()
  totalPages!: number;
}

export class NfcCardUsageLogEntity {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  schoolId!: string;

  @ApiProperty()
  eventId!: string;

  @ApiProperty()
  deviceId!: string;

  @ApiProperty()
  studentId!: string;

  @ApiProperty()
  tagId!: string;

  @ApiProperty()
  tagUid!: string;

  @ApiProperty()
  usageType!: string;

  @ApiProperty()
  locationType!: string;

  @ApiProperty({ nullable: true })
  locationId!: string | null;

  @ApiProperty({ nullable: true })
  locationName!: string | null;

  @ApiProperty()
  occurredAt!: string;

  @ApiProperty({ nullable: true })
  relatedAttendanceId!: string | null;

  @ApiProperty({ nullable: true })
  relatedOrderId!: string | null;

  @ApiProperty({ nullable: true })
  payloadSnapshot!: Record<string, unknown> | null;

  @ApiProperty()
  createdAt!: string;
}

export class NfcUsageTimelineResponseEntity {
  @ApiProperty({ type: () => [NfcCardUsageLogEntity] })
  items!: NfcCardUsageLogEntity[];

  @ApiProperty()
  total!: number;

  @ApiProperty()
  page!: number;

  @ApiProperty()
  limit!: number;

  @ApiProperty()
  totalPages!: number;
}
