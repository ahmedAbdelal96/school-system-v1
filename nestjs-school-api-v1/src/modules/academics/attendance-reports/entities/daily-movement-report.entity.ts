import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AttendanceLocationType, AttendanceStatus, RecordingMethod } from '@prisma/client';
import { ReportSortOrder } from '../dto';
import {
  AttendanceReportAlertEntity,
  AttendanceReportMetadataEntity,
} from './school-attendance-overview-report.entity';
import { DailyMovementExceptionType } from '../dto/query-daily-movement-report.dto';

export type DailyMovementExceptionSeverity = 'warning' | 'critical';

export class DailyMovementSummaryEntity {
  @ApiProperty()
  totalCheckIns: number;

  @ApiProperty()
  totalCheckOuts: number;

  @ApiProperty()
  uniqueStudents: number;

  @ApiProperty()
  lateArrivals: number;

  @ApiProperty()
  missingCheckouts: number;

  @ApiProperty()
  incompleteMovements: number;

  @ApiProperty()
  activeExceptions: number;
}

export class DailyMovementExceptionRowEntity {
  @ApiProperty()
  sessionId: string;

  @ApiProperty()
  studentId: string;

  @ApiProperty()
  studentName: string;

  @ApiPropertyOptional({ nullable: true })
  classId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  className?: string | null;

  @ApiPropertyOptional({ nullable: true })
  gradeLevelId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  gradeLevelName?: string | null;

  @ApiProperty()
  eventDate: string;

  @ApiPropertyOptional({ nullable: true })
  checkInTime?: string | null;

  @ApiPropertyOptional({ nullable: true })
  checkOutTime?: string | null;

  @ApiPropertyOptional({ nullable: true })
  latestEventTime?: string | null;

  @ApiPropertyOptional({ nullable: true, enum: AttendanceStatus })
  status?: AttendanceStatus | null;

  @ApiPropertyOptional({ nullable: true, enum: AttendanceLocationType })
  locationType?: AttendanceLocationType | null;

  @ApiPropertyOptional({ nullable: true })
  locationName?: string | null;

  @ApiPropertyOptional({ nullable: true, enum: RecordingMethod })
  method?: RecordingMethod | null;

  @ApiProperty({ enum: DailyMovementExceptionType })
  exceptionType: DailyMovementExceptionType;

  @ApiProperty({ enum: ['warning', 'critical'] })
  severity: DailyMovementExceptionSeverity;

  @ApiProperty()
  reason: string;
}

export class DailyMovementLateArrivalRowEntity {
  @ApiProperty()
  attendanceId: string;

  @ApiProperty()
  sessionId: string;

  @ApiProperty()
  studentId: string;

  @ApiProperty()
  studentName: string;

  @ApiPropertyOptional({ nullable: true })
  className?: string | null;

  @ApiPropertyOptional({ nullable: true })
  gradeLevelName?: string | null;

  @ApiProperty()
  checkInTime: string;

  @ApiProperty()
  lateByMinutes: number;

  @ApiPropertyOptional({ nullable: true, enum: AttendanceLocationType })
  locationType?: AttendanceLocationType | null;

  @ApiPropertyOptional({ nullable: true })
  locationName?: string | null;
}

export class DailyMovementMissingCheckoutRowEntity {
  @ApiProperty()
  attendanceId: string;

  @ApiProperty()
  sessionId: string;

  @ApiProperty()
  studentId: string;

  @ApiProperty()
  studentName: string;

  @ApiPropertyOptional({ nullable: true })
  className?: string | null;

  @ApiPropertyOptional({ nullable: true })
  gradeLevelName?: string | null;

  @ApiProperty()
  checkInTime: string;

  @ApiProperty()
  minutesOpen: number;

  @ApiPropertyOptional({ nullable: true, enum: AttendanceLocationType })
  locationType?: AttendanceLocationType | null;

  @ApiPropertyOptional({ nullable: true })
  locationName?: string | null;
}

export class DailyMovementExceptionsPaginationEntity {
  @ApiProperty()
  page: number;

  @ApiProperty()
  limit: number;

  @ApiProperty()
  total: number;

  @ApiProperty()
  totalPages: number;

  @ApiProperty()
  sortBy: string;

  @ApiProperty({ enum: ReportSortOrder })
  sortOrder: ReportSortOrder;
}

export class DailyMovementSummaryResponseEntity {
  @ApiProperty({ type: () => AttendanceReportMetadataEntity })
  metadata: AttendanceReportMetadataEntity;

  @ApiProperty({ type: () => DailyMovementSummaryEntity })
  summary: DailyMovementSummaryEntity;

  @ApiPropertyOptional({ type: () => [AttendanceReportAlertEntity] })
  alerts?: AttendanceReportAlertEntity[];
}

export class DailyMovementExceptionsResponseEntity extends DailyMovementSummaryResponseEntity {
  @ApiProperty({ type: () => [DailyMovementExceptionRowEntity] })
  rows: DailyMovementExceptionRowEntity[];

  @ApiProperty({ type: () => DailyMovementExceptionsPaginationEntity })
  pagination: DailyMovementExceptionsPaginationEntity;
}

export class DailyMovementLateArrivalsResponseEntity extends DailyMovementSummaryResponseEntity {
  @ApiProperty({ type: () => [DailyMovementLateArrivalRowEntity] })
  rows: DailyMovementLateArrivalRowEntity[];

  @ApiProperty({ type: () => DailyMovementExceptionsPaginationEntity })
  pagination: DailyMovementExceptionsPaginationEntity;
}

export class DailyMovementMissingCheckoutsResponseEntity extends DailyMovementSummaryResponseEntity {
  @ApiProperty({ type: () => [DailyMovementMissingCheckoutRowEntity] })
  rows: DailyMovementMissingCheckoutRowEntity[];

  @ApiProperty({ type: () => DailyMovementExceptionsPaginationEntity })
  pagination: DailyMovementExceptionsPaginationEntity;
}
