import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ReportSortOrder } from '../dto';
import {
  AttendanceReportAlertEntity,
  AttendanceReportMetadataEntity,
} from './school-attendance-overview-report.entity';

export enum AttendanceRiskListKey {
  ChronicAbsence = 'chronicAbsence',
  FrequentLate = 'frequentLate',
  LowAttendance = 'lowAttendance',
  AbsenteeismAlerts = 'absenteeismAlerts',
}

export type AttendanceRiskSeverity = 'warning' | 'critical';

export class AttendanceRiskListSummaryEntity {
  @ApiProperty({ enum: AttendanceRiskListKey })
  listKey: AttendanceRiskListKey;

  @ApiProperty()
  totalMatched: number;

  @ApiProperty()
  threshold: number;

  @ApiProperty()
  absentThreshold: number;

  @ApiProperty()
  lateThreshold: number;

  @ApiProperty()
  consecutiveAbsenceThreshold: number;
}

export class AttendanceRiskRowEntity {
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
  totalRecords: number;

  @ApiProperty()
  attendanceRate: number;

  @ApiProperty()
  presentCount: number;

  @ApiProperty()
  absentCount: number;

  @ApiProperty()
  lateCount: number;

  @ApiProperty()
  excusedCount: number;

  @ApiProperty()
  consecutiveAbsenceCount: number;

  @ApiPropertyOptional({ nullable: true })
  lastAttendanceDate?: string | null;

  @ApiProperty()
  reason: string;

  @ApiProperty({ enum: ['warning', 'critical'] })
  severity: AttendanceRiskSeverity;
}

export class AttendanceRiskPaginationEntity {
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

export class AttendanceRiskListResponseEntity {
  @ApiProperty({ type: () => AttendanceReportMetadataEntity })
  metadata: AttendanceReportMetadataEntity;

  @ApiProperty({ type: () => AttendanceRiskListSummaryEntity })
  summary: AttendanceRiskListSummaryEntity;

  @ApiProperty({ type: () => [AttendanceRiskRowEntity] })
  rows: AttendanceRiskRowEntity[];

  @ApiProperty({ type: () => AttendanceRiskPaginationEntity })
  pagination: AttendanceRiskPaginationEntity;

  @ApiPropertyOptional({ type: () => [AttendanceReportAlertEntity] })
  alerts?: AttendanceReportAlertEntity[];
}
