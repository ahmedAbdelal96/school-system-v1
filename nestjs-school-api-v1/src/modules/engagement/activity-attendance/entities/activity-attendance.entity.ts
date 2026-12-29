import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AttendanceStatus } from '../../../../shared/constants/attendance-status.enum';

export class ActivityAttendanceEntity {
  @ApiProperty({
    description: 'Activity attendance record ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  id: string;

  @ApiPropertyOptional({
    description: 'Activity ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  activityId?: string;

  @ApiPropertyOptional({
    description: 'School ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  schoolId?: string;

  @ApiPropertyOptional({
    description: 'Student ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  studentId?: string;

  @ApiProperty({
    description: 'Attendance date',
    example: '2024-11-19',
  })
  date: Date;

  @ApiProperty({
    description: 'Attendance status',
    enum: AttendanceStatus,
    example: AttendanceStatus.Present,
  })
  status: AttendanceStatus;

  @ApiPropertyOptional({
    description: 'Creation timestamp',
    example: '2024-11-19T08:30:00Z',
  })
  createdAt?: Date;

  @ApiPropertyOptional({
    description: 'Last update timestamp',
    example: '2024-11-19T08:30:00Z',
  })
  updatedAt?: Date;

  // Related data
  @ApiPropertyOptional({
    description: 'Activity name',
    example: 'Science Club',
  })
  activityName?: string;

  @ApiPropertyOptional({
    description: 'Activity name in Arabic',
    example: 'Science Club',
  })
  activityNameAr?: string;

  @ApiPropertyOptional({
    description: 'Activity category',
    example: 'Club',
  })
  activityCategory?: string;

  @ApiPropertyOptional({
    description: 'Student name',
    example: 'Ahmed Mohamed',
  })
  studentName?: string;

  @ApiPropertyOptional({
    description: 'Student name in Arabic',
    example: 'أحمد محمد',
  })
  studentNameAr?: string;

  @ApiPropertyOptional({ description: 'Student code within the school' })
  studentCode?: string;

  @ApiPropertyOptional({
    description: 'Student class',
    example: 'Grade 10A',
  })
  studentClass?: string;

  constructor(partial?: Partial<ActivityAttendanceEntity>) {
    if (partial) {
      Object.assign(this, partial);
    }
  }
}

export class ActivityAttendanceListResponse {
  @ApiProperty({
    type: [ActivityAttendanceEntity],
    description: 'List of activity attendance records',
  })
  data: ActivityAttendanceEntity[];

  @ApiProperty({
    description: 'Total number of records',
    example: 150,
  })
  total: number;

  @ApiProperty({
    description: 'Current page number',
    example: 1,
  })
  page: number;

  @ApiProperty({
    description: 'Number of items per page',
    example: 10,
  })
  limit: number;
}

export class ActivityAttendanceStatsEntity {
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
    description: 'Total attendance records',
    example: 45,
  })
  totalRecords: number;

  @ApiProperty({
    description: 'Present count',
    example: 40,
  })
  presentCount: number;

  @ApiProperty({
    description: 'Absent count',
    example: 3,
  })
  absentCount: number;

  @ApiProperty({
    description: 'Late count',
    example: 2,
  })
  lateCount: number;

  @ApiProperty({
    description: 'Attendance rate percentage',
    example: 93.3,
  })
  attendanceRate: number;

  @ApiProperty({
    description: 'Activity capacity',
    example: 30,
  })
  capacity: number;

  @ApiProperty({
    description: 'Current participants count',
    example: 28,
  })
  currentParticipants: number;

  @ApiProperty({
    description: 'Participation rate',
    example: 93.3,
  })
  participationRate: number;
}

export class StudentActivitySummaryEntity {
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
    description: 'Total activities attended',
    example: 8,
  })
  totalActivities: number;

  @ApiProperty({
    description: 'Perfect attendance count (100%)',
    example: 5,
  })
  perfectAttendanceCount: number;

  @ApiProperty({
    description: 'Overall attendance rate',
    example: 87.5,
  })
  overallAttendanceRate: number;

  @ApiProperty({
    description: 'Most attended activity category',
    example: 'Sports',
  })
  favoriteCategory: string;

  @ApiProperty({
    type: 'object',
    description: 'Activity-wise attendance summary',
    additionalProperties: {
      type: 'object',
      properties: {
        attended: { type: 'number' },
        total: { type: 'number' },
        rate: { type: 'number' },
      },
    },
    example: {
      'Science Club': { attended: 8, total: 10, rate: 80.0 },
      'Sports Club': { attended: 5, total: 5, rate: 100.0 },
    },
  })
  activityBreakdown: Record<
    string,
    {
      attended: number;
      total: number;
      rate: number;
    }
  >;
}

export class BulkMarkResultEntity {
  @ApiProperty({
    description: 'Total records processed',
    example: 25,
  })
  totalProcessed: number;

  @ApiProperty({
    description: 'Successfully created records',
    example: 23,
  })
  created: number;

  @ApiProperty({
    description: 'Updated existing records',
    example: 2,
  })
  updated: number;

  @ApiProperty({
    description: 'Failed records',
    example: 0,
  })
  failed: number;

  @ApiProperty({
    type: [String],
    description: 'Error messages for failed records',
    example: ['Student not registered for activity'],
  })
  errors: string[];
}
