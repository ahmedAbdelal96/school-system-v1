import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AttendanceContextType, AttendanceStatus } from '@prisma/client';
import { ReportSortOrder } from '../dto';
import {
  AttendanceReportAlertEntity,
  AttendanceReportMetadataEntity,
  SchoolAttendanceTrendPointEntity,
} from './school-attendance-overview-report.entity';

export class StudentAttendanceSummaryEntity {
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
  overallAttendanceRate: number;

  @ApiProperty()
  presentCount: number;

  @ApiProperty()
  absentCount: number;

  @ApiProperty()
  lateCount: number;

  @ApiProperty()
  excusedCount: number;

  @ApiPropertyOptional({ nullable: true })
  lastAttendanceDate?: string | null;

  @ApiProperty()
  isUnderThreshold: boolean;

  @ApiPropertyOptional({ nullable: true, enum: AttendanceContextType })
  selectedContextType?: AttendanceContextType | null;
}

export class StudentAttendanceHistoryRowEntity {
  @ApiProperty()
  attendanceId: string;

  @ApiProperty()
  recordDate: string;

  @ApiProperty({ enum: AttendanceContextType })
  contextType: AttendanceContextType;

  @ApiPropertyOptional({ nullable: true, enum: AttendanceStatus })
  status?: AttendanceStatus | null;

  @ApiPropertyOptional({ nullable: true })
  className?: string | null;

  @ApiPropertyOptional({ nullable: true })
  subjectName?: string | null;

  @ApiPropertyOptional({ nullable: true })
  teacherName?: string | null;

  @ApiPropertyOptional({ nullable: true })
  timetableId?: string | null;
}

export class StudentAttendanceHistoryPaginationEntity {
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

export class StudentAttendanceSummaryResponseEntity {
  @ApiProperty({ type: () => AttendanceReportMetadataEntity })
  metadata: AttendanceReportMetadataEntity;

  @ApiProperty({ type: () => StudentAttendanceSummaryEntity })
  summary: StudentAttendanceSummaryEntity;

  @ApiPropertyOptional({ type: () => [AttendanceReportAlertEntity] })
  alerts?: AttendanceReportAlertEntity[];
}

export class StudentAttendanceTrendResponseEntity extends StudentAttendanceSummaryResponseEntity {
  @ApiProperty({ type: () => [SchoolAttendanceTrendPointEntity] })
  trend: SchoolAttendanceTrendPointEntity[];
}

export class StudentAttendanceHistoryResponseEntity extends StudentAttendanceSummaryResponseEntity {
  @ApiProperty({ type: () => [StudentAttendanceHistoryRowEntity] })
  rows: StudentAttendanceHistoryRowEntity[];

  @ApiProperty({ type: () => StudentAttendanceHistoryPaginationEntity })
  pagination: StudentAttendanceHistoryPaginationEntity;
}
