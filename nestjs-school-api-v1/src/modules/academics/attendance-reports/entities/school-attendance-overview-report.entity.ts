import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AttendanceContextType, StageType } from '@prisma/client';
import { AttendanceOverviewTimeGrain } from '../dto/query-school-attendance-overview.dto';

export class AttendanceReportMetadataEntity {
  @ApiProperty()
  reportKey: string;

  @ApiProperty()
  generatedAt: Date;

  @ApiProperty({ enum: ['school', 'class', 'student'], example: 'school' })
  scope: 'school' | 'class' | 'student';

  @ApiProperty({ enum: AttendanceOverviewTimeGrain })
  timeGrain: AttendanceOverviewTimeGrain;

  @ApiProperty({ type: 'object', additionalProperties: true })
  filtersApplied: Record<string, unknown>;
}

export class AttendanceReportAlertEntity {
  @ApiProperty({ enum: ['info', 'warning', 'critical'] })
  level: 'info' | 'warning' | 'critical';

  @ApiProperty()
  code: string;

  @ApiProperty()
  message: string;
}

export class SchoolAttendanceOverviewSummaryEntity {
  @ApiProperty()
  schoolId: string;

  @ApiProperty()
  schoolName: string;

  @ApiProperty()
  totalStudents: number;

  @ApiProperty()
  totalClasses: number;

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

  @ApiPropertyOptional({ nullable: true, enum: AttendanceContextType })
  selectedContextType?: AttendanceContextType | null;

  @ApiProperty()
  dailyMovementRate: number;

  @ApiProperty()
  classSessionRate: number;
}

export class SchoolAttendanceTrendPointEntity {
  @ApiProperty()
  bucketKey: string;

  @ApiProperty()
  label: string;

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
}

export class ContextTypeBreakdownEntity {
  @ApiProperty({ enum: AttendanceContextType })
  contextType: AttendanceContextType;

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
}

export class GradeLevelBreakdownEntity {
  @ApiProperty()
  gradeLevelId: string;

  @ApiProperty()
  gradeLevelName: string;

  @ApiPropertyOptional({ nullable: true, enum: StageType })
  stage?: StageType | null;

  @ApiProperty()
  totalStudents: number;

  @ApiProperty()
  totalRecords: number;

  @ApiProperty()
  attendanceRate: number;

  @ApiProperty()
  absentCount: number;

  @ApiProperty()
  lateCount: number;
}

export class ClassBreakdownEntity {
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
  attendanceRate: number;

  @ApiProperty()
  absentCount: number;

  @ApiProperty()
  lateCount: number;
}

export class SchoolAttendanceOverviewBreakdownEntity {
  @ApiProperty({ type: () => [ContextTypeBreakdownEntity] })
  byContextType: ContextTypeBreakdownEntity[];

  @ApiProperty({ type: () => [GradeLevelBreakdownEntity] })
  byGradeLevel: GradeLevelBreakdownEntity[];

  @ApiProperty({ type: () => [ClassBreakdownEntity] })
  byClass: ClassBreakdownEntity[];
}

export class SchoolAttendanceOverviewResponseEntity {
  @ApiProperty({ type: () => AttendanceReportMetadataEntity })
  metadata: AttendanceReportMetadataEntity;

  @ApiProperty({ type: () => SchoolAttendanceOverviewSummaryEntity })
  summary: SchoolAttendanceOverviewSummaryEntity;

  @ApiPropertyOptional({ type: () => [AttendanceReportAlertEntity] })
  alerts?: AttendanceReportAlertEntity[];
}

export class SchoolAttendanceOverviewTrendResponseEntity extends SchoolAttendanceOverviewResponseEntity {
  @ApiProperty({ type: () => [SchoolAttendanceTrendPointEntity] })
  trend: SchoolAttendanceTrendPointEntity[];
}

export class SchoolAttendanceOverviewBreakdownResponseEntity extends SchoolAttendanceOverviewResponseEntity {
  @ApiProperty({ type: () => SchoolAttendanceOverviewBreakdownEntity })
  breakdown: SchoolAttendanceOverviewBreakdownEntity;
}
