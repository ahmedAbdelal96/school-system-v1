import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AttendanceStatus } from '@prisma/client';
import { ReportSortOrder } from '../dto';
import {
  AttendanceReportAlertEntity,
  AttendanceReportMetadataEntity,
} from './school-attendance-overview-report.entity';

export class ClassSessionSummaryEntity {
  @ApiProperty()
  totalScheduledSessions: number;

  @ApiProperty()
  markedSessions: number;

  @ApiProperty()
  unmarkedSessions: number;

  @ApiProperty()
  coverageRate: number;

  @ApiProperty()
  totalRecords: number;

  @ApiProperty()
  presentCount: number;

  @ApiProperty()
  absentCount: number;

  @ApiProperty()
  lateCount: number;

  @ApiProperty()
  excusedCount: number;

  @ApiProperty()
  totalTimetables: number;
}

export class ClassSessionTimetableRowEntity {
  @ApiProperty()
  timetableId: string;

  @ApiPropertyOptional({ nullable: true })
  classId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  className?: string | null;

  @ApiPropertyOptional({ nullable: true })
  subjectId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  subjectName?: string | null;

  @ApiPropertyOptional({ nullable: true })
  teacherId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  teacherName?: string | null;

  @ApiPropertyOptional({ nullable: true })
  dayOfWeek?: string | null;

  @ApiPropertyOptional({ nullable: true })
  startTime?: string | null;

  @ApiPropertyOptional({ nullable: true })
  endTime?: string | null;

  @ApiPropertyOptional({ nullable: true })
  periodNumber?: number | null;

  @ApiProperty()
  scheduledSessions: number;

  @ApiProperty()
  markedSessions: number;

  @ApiProperty()
  unmarkedSessions: number;

  @ApiProperty()
  coverageRate: number;

  @ApiProperty()
  totalRecords: number;

  @ApiProperty()
  presentCount: number;

  @ApiProperty()
  absentCount: number;

  @ApiProperty()
  lateCount: number;

  @ApiProperty()
  excusedCount: number;

  @ApiPropertyOptional({ nullable: true })
  latestMarkedDate?: string | null;
}

export class ClassSessionStudentRowEntity {
  @ApiProperty()
  studentId: string;

  @ApiProperty()
  studentName: string;

  @ApiPropertyOptional({ nullable: true, enum: AttendanceStatus })
  status?: AttendanceStatus | null;

  @ApiProperty()
  isMarked: boolean;

  @ApiPropertyOptional({ nullable: true })
  attendanceId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  recordTimestamp?: string | null;
}

export class ClassSessionStudentsSummaryEntity {
  @ApiProperty()
  timetableId: string;

  @ApiProperty()
  sessionDate: string;

  @ApiPropertyOptional({ nullable: true })
  className?: string | null;

  @ApiPropertyOptional({ nullable: true })
  subjectName?: string | null;

  @ApiPropertyOptional({ nullable: true })
  teacherName?: string | null;

  @ApiProperty()
  totalStudents: number;

  @ApiProperty()
  markedStudents: number;

  @ApiProperty()
  unmarkedStudents: number;

  @ApiProperty()
  coverageRate: number;

  @ApiProperty()
  presentCount: number;

  @ApiProperty()
  absentCount: number;

  @ApiProperty()
  lateCount: number;

  @ApiProperty()
  excusedCount: number;
}

export class ClassSessionPaginationEntity {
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

export class ClassSessionSummaryResponseEntity {
  @ApiProperty({ type: () => AttendanceReportMetadataEntity })
  metadata: AttendanceReportMetadataEntity;

  @ApiProperty({ type: () => ClassSessionSummaryEntity })
  summary: ClassSessionSummaryEntity;

  @ApiPropertyOptional({ type: () => [AttendanceReportAlertEntity] })
  alerts?: AttendanceReportAlertEntity[];
}

export class ClassSessionTimetableResponseEntity extends ClassSessionSummaryResponseEntity {
  @ApiProperty({ type: () => [ClassSessionTimetableRowEntity] })
  rows: ClassSessionTimetableRowEntity[];

  @ApiProperty({ type: () => ClassSessionPaginationEntity })
  pagination: ClassSessionPaginationEntity;
}

export class ClassSessionStudentsResponseEntity {
  @ApiProperty({ type: () => AttendanceReportMetadataEntity })
  metadata: AttendanceReportMetadataEntity;

  @ApiProperty({ type: () => ClassSessionStudentsSummaryEntity })
  summary: ClassSessionStudentsSummaryEntity;

  @ApiProperty({ type: () => [ClassSessionStudentRowEntity] })
  rows: ClassSessionStudentRowEntity[];

  @ApiProperty({ type: () => ClassSessionPaginationEntity })
  pagination: ClassSessionPaginationEntity;

  @ApiPropertyOptional({ type: () => [AttendanceReportAlertEntity] })
  alerts?: AttendanceReportAlertEntity[];
}
