import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CalendarEventType } from '../../../../shared/constants/calendar-event-type.enum';

export class AcademicCalendarEntity {
  @ApiProperty({
    description: 'Academic calendar event ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  id: string;

  @ApiPropertyOptional({
    description: 'School ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  schoolId?: string;

  @ApiPropertyOptional({
    description: 'Academic year ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  academicYearId?: string;

  @ApiProperty({
    description: 'Event type',
    enum: CalendarEventType,
    example: CalendarEventType.Holiday,
  })
  eventType: CalendarEventType;

  @ApiProperty({
    description: 'Event title',
    example: 'Eid al-Fitr Holiday',
  })
  title: string;

  @ApiPropertyOptional({
    description: 'Event title in Arabic',
    example: 'Holiday Eid al-Fitr',
  })
  titleAr?: string;

  @ApiPropertyOptional({
    description: 'Event description',
    example: 'Two-week holiday for Eid al-Fitr celebration',
  })
  description?: string;

  @ApiProperty({
    description: 'Event start date',
    example: '2024-04-10',
  })
  startDate: Date;

  @ApiPropertyOptional({
    description: 'Event end date',
    example: '2024-04-15',
  })
  endDate?: Date;

  @ApiProperty({
    description: 'Whether this event is recurring',
    example: false,
  })
  isRecurring: boolean;

  @ApiPropertyOptional({
    description: 'Recurring rule',
    example: 'WEEKLY',
  })
  recurringRule?: string;

  @ApiPropertyOptional({
    description: 'Event color for calendar display',
    example: '#FF5733',
  })
  color?: string;

  @ApiPropertyOptional({
    description: 'Creation timestamp',
    example: '2024-01-01T08:00:00Z',
  })
  createdAt?: Date;

  @ApiPropertyOptional({
    description: 'Last update timestamp',
    example: '2024-01-01T08:00:00Z',
  })
  updatedAt?: Date;

  // Related data
  @ApiPropertyOptional({
    description: 'Academic year name',
    example: '2024-2025',
  })
  academicYearName?: string;

  @ApiPropertyOptional({
    description: 'Academic year name in Arabic',
    example: '2024-2025',
  })
  academicYearNameAr?: string;

  constructor(partial?: Partial<AcademicCalendarEntity>) {
    if (partial) {
      Object.assign(this, partial);
    }
  }
}

export class AcademicCalendarListResponse {
  @ApiProperty({
    type: [AcademicCalendarEntity],
    description: 'List of academic calendar events',
  })
  data: AcademicCalendarEntity[];

  @ApiProperty({
    description: 'Total number of events',
    example: 25,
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

export class CalendarStatsEntity {
  @ApiProperty({
    description: 'Total events',
    example: 45,
  })
  totalEvents: number;

  @ApiProperty({
    description: 'Holiday events count',
    example: 12,
  })
  holidaysCount: number;

  @ApiProperty({
    description: 'Exam events count',
    example: 8,
  })
  examsCount: number;

  @ApiProperty({
    description: 'Activity events count',
    example: 15,
  })
  activitiesCount: number;

  @ApiProperty({
    description: 'Meeting events count',
    example: 10,
  })
  meetingsCount: number;

  @ApiProperty({
    description: 'Total holiday days',
    example: 35,
  })
  totalHolidayDays: number;

  @ApiProperty({
    description: 'Upcoming events in next 30 days',
    example: 5,
  })
  upcomingEventsCount: number;

  @ApiProperty({
    type: 'object',
    description: 'Events breakdown by month',
    additionalProperties: { type: 'number' },
    example: {
      '2024-01': 3,
      '2024-02': 5,
      '2024-03': 2,
    },
  })
  monthlyBreakdown: Record<string, number>;
}

export class AttendanceImpactEntity {
  @ApiProperty({
    description: 'Date',
    example: '2024-04-10',
  })
  date: string;

  @ApiProperty({
    description: 'Event type',
    enum: CalendarEventType,
    example: CalendarEventType.Holiday,
  })
  eventType: CalendarEventType;

  @ApiProperty({
    description: 'Event title',
    example: 'Eid al-Fitr Holiday',
  })
  title: string;

  @ApiProperty({
    description: 'Attendance impact',
    example: 'No attendance required - Holiday',
  })
  attendanceImpact: string;

  @ApiProperty({
    description: 'Affects attendance calculation',
    example: false,
  })
  affectsAttendance: boolean;
}

export class AttendanceConstraintsResponse {
  @ApiProperty({
    description: 'Date range start',
    example: '2024-01-01',
  })
  startDate: string;

  @ApiProperty({
    description: 'Date range end',
    example: '2024-12-31',
  })
  endDate: string;

  @ApiProperty({
    type: [AttendanceImpactEntity],
    description: 'List of events that impact attendance',
  })
  events: AttendanceImpactEntity[];

  @ApiProperty({
    description: 'Total active days (excluding holidays)',
    example: 180,
  })
  totalActiveDays: number;

  @ApiProperty({
    description: 'Total holiday days',
    example: 25,
  })
  totalHolidayDays: number;

  @ApiProperty({
    description: 'Academic year name',
    example: '2024-2025',
  })
  academicYearName: string;
}
