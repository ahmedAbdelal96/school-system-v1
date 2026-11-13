import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AttendanceStatus } from '../../../../shared/constants/attendance-status.enum';

export class AttendanceEntity {
  @ApiProperty({
    description: 'Attendance record ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  id: string;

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

  @ApiPropertyOptional({
    description: 'Device ID (for NFC-based attendance)',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  deviceId?: string;

  @ApiPropertyOptional({
    description: 'Source device event ID for idempotent NFC gate attendance',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  sourceDeviceEventId?: string;

  @ApiPropertyOptional({
    description: 'Optional note',
    example: 'Front gate',
  })
  note?: string | null;

  @ApiProperty({
    description: 'Attendance timestamp',
    example: '2024-11-18T08:30:00Z',
  })
  timestamp: Date;

  @ApiProperty({
    description: 'Attendance status',
    enum: AttendanceStatus,
    example: AttendanceStatus.Present,
  })
  status: AttendanceStatus;

  @ApiPropertyOptional({
    description: 'Creation timestamp',
    example: '2024-11-18T08:30:00Z',
  })
  createdAt?: Date;

  @ApiPropertyOptional({
    description: 'Last update timestamp',
    example: '2024-11-18T08:30:00Z',
  })
  updatedAt?: Date;

  // Related data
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

  @ApiPropertyOptional({
    description: 'Student class',
    example: 'Grade 10A',
  })
  studentClass?: string;

  @ApiPropertyOptional({
    description: 'Device location',
    example: 'Main Gate',
  })
  deviceLocation?: string;

  constructor(partial?: Partial<AttendanceEntity>) {
    if (partial) {
      Object.assign(this, partial);
    }
  }
}

export class AttendanceListResponse {
  @ApiProperty({
    type: [AttendanceEntity],
    description: 'List of attendance records',
  })
  data: AttendanceEntity[];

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

export class AttendanceStatsEntity {
  @ApiProperty({
    description: 'Total attendance records',
    example: 1250,
  })
  totalRecords: number;

  @ApiProperty({
    description: 'Present count',
    example: 1100,
  })
  presentCount: number;

  @ApiProperty({
    description: 'Absent count',
    example: 100,
  })
  absentCount: number;

  @ApiProperty({
    description: 'Late count',
    example: 50,
  })
  lateCount: number;

  @ApiProperty({
    description: 'Attendance rate percentage',
    example: 88.0,
  })
  attendanceRate: number;

  @ApiProperty({
    description: "Today's attendance summary",
    example: {
      present: 95,
      absent: 15,
      late: 5,
      total: 115,
    },
  })
  todaysSummary: {
    present: number;
    absent: number;
    late: number;
    total: number;
  };

  @ApiProperty({
    description: 'Weekly attendance trend',
    example: [
      { date: '2024-11-11', rate: 85.5 },
      { date: '2024-11-12', rate: 87.2 },
      { date: '2024-11-13', rate: 89.1 },
    ],
  })
  weeklyTrend: Array<{
    date: string;
    rate: number;
  }>;
}

export class StudentAttendanceSummaryEntity {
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
    description: 'Total days',
    example: 20,
  })
  totalDays: number;

  @ApiProperty({
    description: 'Present days',
    example: 18,
  })
  presentDays: number;

  @ApiProperty({
    description: 'Absent days',
    example: 1,
  })
  absentDays: number;

  @ApiProperty({
    description: 'Late days',
    example: 1,
  })
  lateDays: number;

  @ApiProperty({
    description: 'Attendance percentage',
    example: 90.0,
  })
  attendancePercentage: number;

  @ApiProperty({
    description: 'Current streak',
    example: 5,
  })
  currentStreak: number;
}
