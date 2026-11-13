import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AttendanceContextType } from '@prisma/client';
import {
  AttendanceReportAlertEntity,
  AttendanceReportMetadataEntity,
  SchoolAttendanceTrendPointEntity,
} from './school-attendance-overview-report.entity';

export class ClassAttendanceSummaryEntity {
  @ApiProperty()
  classId: string;

  @ApiProperty()
  className: string;

  @ApiPropertyOptional({ nullable: true })
  gradeLevelName?: string | null;

  @ApiProperty()
  totalStudents: number;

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

  @ApiProperty()
  underThresholdStudents: number;

  @ApiPropertyOptional({ nullable: true, enum: AttendanceContextType })
  selectedContextType?: AttendanceContextType | null;
}

export class ClassAttendanceStudentRowEntity {
  @ApiProperty()
  studentId: string;

  @ApiProperty()
  studentName: string;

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

  @ApiPropertyOptional({ nullable: true })
  lastAttendanceDate?: string | null;

  @ApiProperty()
  isUnderThreshold: boolean;
}

export class AttendanceRowsPaginationEntity {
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

  @ApiProperty({ enum: ['asc', 'desc'] })
  sortOrder: 'asc' | 'desc';
}

export class ClassAttendanceSummaryResponseEntity {
  @ApiProperty({ type: () => AttendanceReportMetadataEntity })
  metadata: AttendanceReportMetadataEntity;

  @ApiProperty({ type: () => ClassAttendanceSummaryEntity })
  summary: ClassAttendanceSummaryEntity;

  @ApiPropertyOptional({ type: () => [AttendanceReportAlertEntity] })
  alerts?: AttendanceReportAlertEntity[];
}

export class ClassAttendanceTrendResponseEntity extends ClassAttendanceSummaryResponseEntity {
  @ApiProperty({ type: () => [SchoolAttendanceTrendPointEntity] })
  trend: SchoolAttendanceTrendPointEntity[];
}

export class ClassAttendanceStudentsResponseEntity extends ClassAttendanceSummaryResponseEntity {
  @ApiProperty({ type: () => [ClassAttendanceStudentRowEntity] })
  rows: ClassAttendanceStudentRowEntity[];

  @ApiProperty({ type: () => AttendanceRowsPaginationEntity })
  pagination: AttendanceRowsPaginationEntity;
}
