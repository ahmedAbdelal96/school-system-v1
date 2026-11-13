import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ReportType, ReportPeriod } from '../dto/query-attendance-reports.dto';

export class AttendanceReportBaseEntity {
  @ApiProperty({
    description: 'Report ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  id: string;

  @ApiPropertyOptional({
    description: 'Report period',
    enum: ReportPeriod,
    example: ReportPeriod.Monthly,
  })
  period?: ReportPeriod;

  @ApiPropertyOptional({
    description: 'Report start date',
    example: '2024-01-01',
  })
  startDate?: string;

  @ApiPropertyOptional({
    description: 'Report end date',
    example: '2024-12-31',
  })
  endDate?: string;

  @ApiPropertyOptional({
    description: 'Academic year name',
    example: '2024-2025',
  })
  academicYearName?: string;

  @ApiProperty({
    description: 'Report generation timestamp',
    example: '2024-11-19T10:00:00Z',
  })
  generatedAt: Date;
}

// Student-specific reports
export class StudentAttendanceSummaryEntity extends AttendanceReportBaseEntity {
  @ApiProperty({
    description: 'Student ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  studentId: string;

  @ApiProperty({
    description: 'Student name',
    example: 'Ahmed Mohamed',
  })
  studentName: string;

  @ApiProperty({
    description: 'Student class',
    example: 'Grade 10A',
  })
  studentClass: string;

  @ApiProperty({
    description: 'Overall attendance rate',
    example: 87.5,
  })
  overallAttendanceRate: number;

  @ApiProperty({
    description: 'Total active days',
    example: 180,
  })
  totalActiveDays: number;

  @ApiProperty({
    description: 'Present days',
    example: 157,
  })
  presentDays: number;

  @ApiProperty({
    description: 'Absent days',
    example: 18,
  })
  absentDays: number;

  @ApiProperty({
    description: 'Late days',
    example: 5,
  })
  lateDays: number;

  @ApiProperty({
    type: 'object',
    description: 'Attendance breakdown by type',
    additionalProperties: {
      type: 'object',
      properties: {
        present: { type: 'number' },
        absent: { type: 'number' },
        late: { type: 'number' },
        rate: { type: 'number' },
      },
    },
    example: {
      'Daily Attendance': { present: 120, absent: 15, late: 3, rate: 88.9 },
      'Class Attendance': { present: 37, absent: 3, late: 2, rate: 90.2 },
      'Activity Attendance': { present: 8, absent: 1, late: 0, rate: 88.9 },
    },
  })
  attendanceBreakdown: Record<
    string,
    {
      present: number;
      absent: number;
      late: number;
      rate: number;
    }
  >;

  @ApiProperty({
    type: 'object',
    description: 'Subject-wise attendance',
    additionalProperties: {
      type: 'object',
      properties: {
        present: { type: 'number' },
        absent: { type: 'number' },
        rate: { type: 'number' },
      },
    },
    example: {
      Mathematics: { present: 15, absent: 2, rate: 88.2 },
      English: { present: 18, absent: 1, rate: 94.7 },
    },
  })
  subjectAttendance: Record<
    string,
    {
      present: number;
      absent: number;
      rate: number;
    }
  >;

  @ApiProperty({
    description: 'Current attendance streak',
    example: 12,
  })
  currentStreak: number;

  @ApiProperty({
    description: 'Best attendance streak',
    example: 25,
  })
  bestStreak: number;

  @ApiPropertyOptional({
    description: 'Comparison with previous period',
    example: {
      previousRate: 85.2,
      change: 2.3,
      trend: 'improving',
    },
  })
  comparison?: {
    previousRate: number;
    change: number;
    trend: 'improving' | 'declining' | 'stable';
  };
}

// Class-specific reports
export class ClassAttendanceSummaryEntity extends AttendanceReportBaseEntity {
  @ApiProperty({
    description: 'Class ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  classId: string;

  @ApiProperty({
    description: 'Class name',
    example: 'Grade 10A',
  })
  className: string;

  @ApiProperty({
    description: 'Total students in class',
    example: 28,
  })
  totalStudents: number;

  @ApiProperty({
    description: 'Average attendance rate',
    example: 89.5,
  })
  averageAttendanceRate: number;

  @ApiProperty({
    description: 'Students with perfect attendance',
    example: 8,
  })
  perfectAttendanceCount: number;

  @ApiProperty({
    description: 'Students with low attendance (< 75%)',
    example: 3,
  })
  lowAttendanceCount: number;

  @ApiProperty({
    type: 'array',
    description: 'Top performing students',
    example: [
      { studentName: 'Ahmed Mohamed', rate: 98.5 },
      { studentName: 'Sara Ahmed', rate: 97.2 },
    ],
  })
  topPerformers: Array<{
    studentName: string;
    rate: number;
  }>;

  @ApiProperty({
    type: 'array',
    description: 'Students needing attention',
    example: [
      { studentName: 'Mohamed Ali', rate: 65.3 },
      { studentName: 'Fatima Hassan', rate: 72.1 },
    ],
  })
  needsAttention: Array<{
    studentName: string;
    rate: number;
  }>;

  @ApiProperty({
    type: 'object',
    description: 'Daily attendance trends',
    additionalProperties: { type: 'number' },
    example: {
      '2024-11-01': 92.5,
      '2024-11-02': 88.9,
      '2024-11-03': 95.2,
    },
  })
  dailyTrends: Record<string, number>;
}

// Subject-specific reports
export class SubjectAttendanceSummaryEntity extends AttendanceReportBaseEntity {
  @ApiProperty({
    description: 'Subject ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  subjectId: string;

  @ApiProperty({
    description: 'Subject name',
    example: 'Mathematics',
  })
  subjectName: string;

  @ApiProperty({
    description: 'Total classes conducted',
    example: 45,
  })
  totalClasses: number;

  @ApiProperty({
    description: 'Average attendance rate',
    example: 91.2,
  })
  averageAttendanceRate: number;

  @ApiProperty({
    description: 'Teacher name',
    example: 'Dr. Mohamed Ahmed',
  })
  teacherName: string;

  @ApiProperty({
    type: 'object',
    description: 'Attendance by class',
    additionalProperties: {
      type: 'object',
      properties: {
        classes: { type: 'number' },
        averageRate: { type: 'number' },
      },
    },
    example: {
      'Grade 10A': { classes: 15, averageRate: 93.5 },
      'Grade 10B': { classes: 15, averageRate: 89.2 },
    },
  })
  attendanceByClass: Record<
    string,
    {
      classes: number;
      averageRate: number;
    }
  >;
}

// Activity-specific reports
export class ActivityAttendanceSummaryEntity extends AttendanceReportBaseEntity {
  @ApiProperty({
    description: 'Activity ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  activityId: string;

  @ApiProperty({
    description: 'Activity name',
    example: 'Science Club',
  })
  activityName: string;

  @ApiProperty({
    description: 'Activity category',
    example: 'Club',
  })
  activityCategory: string;

  @ApiProperty({
    description: 'Total sessions',
    example: 12,
  })
  totalSessions: number;

  @ApiProperty({
    description: 'Total registered participants',
    example: 25,
  })
  totalRegistered: number;

  @ApiProperty({
    description: 'Average participation rate',
    example: 87.5,
  })
  averageParticipationRate: number;

  @ApiProperty({
    description: 'Most active participants',
    example: [
      { studentName: 'Ahmed Mohamed', sessions: 12 },
      { studentName: 'Sara Ahmed', sessions: 11 },
    ],
  })
  mostActiveParticipants: Array<{
    studentName: string;
    sessions: number;
  }>;
}

// School overview reports
export class SchoolAttendanceOverviewEntity extends AttendanceReportBaseEntity {
  @ApiProperty({
    description: 'School ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  schoolId: string;

  @ApiProperty({
    description: 'School name',
    example: 'Al-Noor International School',
  })
  schoolName: string;

  @ApiProperty({
    description: 'Total students',
    example: 1200,
  })
  totalStudents: number;

  @ApiProperty({
    description: 'Total active classes',
    example: 45,
  })
  totalClasses: number;

  @ApiProperty({
    description: 'Overall attendance rate',
    example: 88.5,
  })
  overallAttendanceRate: number;

  @ApiProperty({
    type: 'object',
    description: 'Attendance by grade',
    additionalProperties: { type: 'number' },
    example: {
      'Grade 1': 92.5,
      'Grade 2': 89.2,
      'Grade 3': 87.8,
    },
  })
  attendanceByGrade: Record<string, number>;

  @ApiProperty({
    type: 'object',
    description: 'Attendance by type',
    additionalProperties: { type: 'number' },
    example: {
      'Daily Attendance': 89.2,
      'Class Attendance': 87.5,
      'Activity Attendance': 91.3,
    },
  })
  attendanceByType: Record<string, number>;

  @ApiProperty({
    description: 'Total absent days this period',
    example: 1250,
  })
  totalAbsentDays: number;

  @ApiProperty({
    description: 'Total late arrivals this period',
    example: 340,
  })
  totalLateArrivals: number;

  @ApiProperty({
    type: 'object',
    description: 'Weekly trends',
    additionalProperties: { type: 'number' },
    example: {
      'Week 1': 89.2,
      'Week 2': 87.5,
      'Week 3': 90.1,
      'Week 4': 88.9,
    },
  })
  weeklyTrends: Record<string, number>;

  @ApiProperty({
    type: 'array',
    description: 'Top performing classes',
    example: [
      { className: 'Grade 1A', rate: 95.2 },
      { className: 'Grade 2B', rate: 94.1 },
    ],
  })
  topPerformingClasses: Array<{
    className: string;
    rate: number;
  }>;

  @ApiProperty({
    type: 'array',
    description: 'Classes needing attention',
    example: [
      { className: 'Grade 8C', rate: 75.2 },
      { className: 'Grade 9A', rate: 72.1 },
    ],
  })
  classesNeedingAttention: Array<{
    className: string;
    rate: number;
  }>;
}

// Comparative reports
export class ComparativeAttendanceReportEntity extends AttendanceReportBaseEntity {
  @ApiProperty({
    description: 'Comparison type',
    example: 'period-over-period',
  })
  comparisonType: string;

  @ApiProperty({
    description: 'Base period',
    example: 'Previous Month (Oct 2024)',
  })
  basePeriod: string;

  @ApiProperty({
    description: 'Comparison period',
    example: 'Current Month (Nov 2024)',
  })
  comparisonPeriod: string;

  @ApiProperty({
    description: 'Overall change percentage',
    example: 2.5,
  })
  overallChange: number;

  @ApiProperty({
    description: 'Trend direction',
    example: 'improving',
    enum: ['improving', 'declining', 'stable'],
  })
  trend: 'improving' | 'declining' | 'stable';

  @ApiProperty({
    type: 'object',
    description: 'Grade-wise comparison',
    additionalProperties: {
      type: 'object',
      properties: {
        base: { type: 'number' },
        comparison: { type: 'number' },
        change: { type: 'number' },
      },
    },
    example: {
      'Grade 1': { base: 88.5, comparison: 91.2, change: 2.7 },
      'Grade 2': { base: 85.2, comparison: 87.8, change: 2.6 },
    },
  })
  gradeComparison: Record<
    string,
    {
      base: number;
      comparison: number;
      change: number;
    }
  >;

  @ApiProperty({
    type: 'array',
    description: 'Significant changes',
    example: [
      { category: 'Grade 3', change: 5.2, direction: 'improving' },
      { category: 'Grade 7', change: -3.1, direction: 'declining' },
    ],
  })
  significantChanges: Array<{
    category: string;
    change: number;
    direction: 'improving' | 'declining' | 'stable';
  }>;
}

// Response wrapper
export class AttendanceReportResponse {
  @ApiProperty({
    description: 'Report metadata',
  })
  metadata: {
    reportType: ReportType;
    generatedAt: Date;
    period: {
      start: string;
      end: string;
    };
    filters: Record<string, any>;
  };

  @ApiProperty({
    description: 'Report data - varies by report type',
    oneOf: [
      { $ref: '#/components/schemas/StudentAttendanceSummaryEntity' },
      { $ref: '#/components/schemas/ClassAttendanceSummaryEntity' },
      { $ref: '#/components/schemas/SchoolAttendanceOverviewEntity' },
      { $ref: '#/components/schemas/ComparativeAttendanceReportEntity' },
    ],
  })
  data: any;

  @ApiPropertyOptional({
    description: 'Additional insights and recommendations',
  })
  insights?: {
    summary: string;
    recommendations: string[];
    alerts: string[];
  };
}
