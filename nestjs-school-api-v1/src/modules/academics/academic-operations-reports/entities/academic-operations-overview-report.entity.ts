import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  AcademicOperationsDetailsSortBy,
  AcademicOperationsDetailsSortOrder,
  AcademicOperationsOverviewTimeGrain,
} from '../dto';

export type AcademicOperationsAlertLevel = 'info' | 'warning' | 'critical';
export type AcademicOperationsScope = 'school';
export type OperationalGapType =
  | 'CLASS_WITHOUT_SUBJECTS'
  | 'CLASS_WITHOUT_TIMETABLE'
  | 'SUBJECT_WITHOUT_TEACHER_ALLOCATION';

export class AcademicOperationsReportMetadataEntity {
  @ApiProperty()
  reportKey: string;

  @ApiProperty()
  generatedAt: Date;

  @ApiProperty({ enum: ['school'], example: 'school' })
  scope: AcademicOperationsScope;

  @ApiProperty({ enum: AcademicOperationsOverviewTimeGrain })
  timeGrain: AcademicOperationsOverviewTimeGrain;

  @ApiProperty({ type: 'object', additionalProperties: true })
  filtersApplied: Record<string, unknown>;
}

export class AcademicOperationsReportAlertEntity {
  @ApiProperty({ enum: ['info', 'warning', 'critical'] })
  level: AcademicOperationsAlertLevel;

  @ApiProperty()
  code: string;

  @ApiProperty()
  message: string;
}

export class AcademicOperationsOverviewSummaryEntity {
  @ApiProperty()
  totalClasses: number;

  @ApiProperty()
  totalSubjects: number;

  @ApiProperty()
  totalTeachers: number;

  @ApiProperty()
  totalClassSubjectLinks: number;

  @ApiProperty()
  totalTeacherSubjectLinks: number;

  @ApiProperty()
  totalTimetableSlots: number;

  @ApiProperty()
  activeTimetableSlots: number;

  @ApiProperty()
  classesWithSubjectMap: number;

  @ApiProperty()
  classesWithoutSubjectMap: number;

  @ApiProperty()
  classesWithTimetable: number;

  @ApiProperty()
  classesWithoutTimetable: number;

  @ApiProperty()
  subjectsWithTeacherAllocation: number;

  @ApiProperty()
  subjectsWithoutTeacherAllocation: number;

  @ApiProperty()
  classSubjectCompletenessRate: number;

  @ApiProperty()
  timetableCoverageRate: number;

  @ApiProperty()
  teacherSubjectCoverageRate: number;

  @ApiProperty()
  readinessScore: number;

  @ApiProperty()
  totalOperationalGaps: number;
}

export class AcademicOperationsTrendPointEntity {
  @ApiProperty()
  bucketKey: string;

  @ApiProperty()
  label: string;

  @ApiProperty()
  timetableSlotsCreated: number;

  @ApiProperty()
  classSubjectLinksCreated: number;

  @ApiProperty()
  teacherSubjectLinksCreated: number;
}

export class AcademicOperationsClassBreakdownEntity {
  @ApiProperty()
  classId: string;

  @ApiProperty()
  className: string;

  @ApiPropertyOptional({ nullable: true })
  gradeLevelName?: string | null;

  @ApiProperty()
  subjectLinks: number;

  @ApiProperty()
  timetableSlots: number;

  @ApiProperty({ enum: ['ready', 'warning', 'critical'] })
  readiness: 'ready' | 'warning' | 'critical';
}

export class AcademicOperationsSubjectBreakdownEntity {
  @ApiProperty()
  subjectId: string;

  @ApiProperty()
  subjectName: string;

  @ApiPropertyOptional({ nullable: true })
  subjectNameAr?: string | null;

  @ApiProperty()
  classLinks: number;

  @ApiProperty()
  teacherAllocations: number;

  @ApiProperty()
  timetableSlots: number;

  @ApiProperty({ enum: ['ready', 'warning', 'critical'] })
  readiness: 'ready' | 'warning' | 'critical';
}

export class AcademicOperationsOverviewBreakdownEntity {
  @ApiProperty({ type: () => [AcademicOperationsClassBreakdownEntity] })
  byClass: AcademicOperationsClassBreakdownEntity[];

  @ApiProperty({ type: () => [AcademicOperationsSubjectBreakdownEntity] })
  bySubject: AcademicOperationsSubjectBreakdownEntity[];
}

export class AcademicOperationsGapRowEntity {
  @ApiProperty({
    enum: [
      'CLASS_WITHOUT_SUBJECTS',
      'CLASS_WITHOUT_TIMETABLE',
      'SUBJECT_WITHOUT_TEACHER_ALLOCATION',
    ],
  })
  gapType: OperationalGapType;

  @ApiProperty({ enum: ['warning', 'critical'] })
  severity: Exclude<AcademicOperationsAlertLevel, 'info'>;

  @ApiProperty()
  entityId: string;

  @ApiProperty()
  entityName: string;

  @ApiPropertyOptional({ nullable: true })
  gradeLevelName?: string | null;

  @ApiPropertyOptional({ nullable: true })
  classId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  subjectId?: string | null;

  @ApiProperty()
  gapValue: number;

  @ApiProperty()
  message: string;
}

export class AcademicOperationsDetailsPaginationEntity {
  @ApiProperty()
  page: number;

  @ApiProperty()
  limit: number;

  @ApiProperty()
  total: number;

  @ApiProperty()
  totalPages: number;

  @ApiProperty({ enum: AcademicOperationsDetailsSortBy })
  sortBy: AcademicOperationsDetailsSortBy;

  @ApiProperty({ enum: AcademicOperationsDetailsSortOrder })
  sortOrder: AcademicOperationsDetailsSortOrder;
}

export class AcademicOperationsOverviewResponseEntity {
  @ApiProperty({ type: () => AcademicOperationsReportMetadataEntity })
  metadata: AcademicOperationsReportMetadataEntity;

  @ApiProperty({ type: () => AcademicOperationsOverviewSummaryEntity })
  summary: AcademicOperationsOverviewSummaryEntity;

  @ApiPropertyOptional({ type: () => [AcademicOperationsReportAlertEntity] })
  alerts?: AcademicOperationsReportAlertEntity[];
}

export class AcademicOperationsOverviewTrendResponseEntity extends AcademicOperationsOverviewResponseEntity {
  @ApiProperty({ type: () => [AcademicOperationsTrendPointEntity] })
  trend: AcademicOperationsTrendPointEntity[];
}

export class AcademicOperationsOverviewBreakdownResponseEntity extends AcademicOperationsOverviewResponseEntity {
  @ApiProperty({ type: () => AcademicOperationsOverviewBreakdownEntity })
  breakdown: AcademicOperationsOverviewBreakdownEntity;
}

export class AcademicOperationsOverviewDetailsResponseEntity extends AcademicOperationsOverviewResponseEntity {
  @ApiProperty({ type: () => [AcademicOperationsGapRowEntity] })
  rows: AcademicOperationsGapRowEntity[];

  @ApiProperty({ type: () => AcademicOperationsDetailsPaginationEntity })
  pagination: AcademicOperationsDetailsPaginationEntity;
}
