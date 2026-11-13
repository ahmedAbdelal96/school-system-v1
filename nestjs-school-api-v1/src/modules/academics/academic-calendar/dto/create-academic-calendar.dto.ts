import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsUUID,
  IsOptional,
  IsDateString,
  IsEnum,
  IsString,
  IsBoolean,
  MaxLength,
} from 'class-validator';
import { CalendarEventType } from '../../../../shared/constants/calendar-event-type.enum';

export class CreateAcademicCalendarDto {
  @ApiProperty({
    description: 'Academic year ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsOptional()
  @IsUUID()
  academicYearId?: string;

  @ApiProperty({
    description: 'Event type',
    enum: CalendarEventType,
    example: CalendarEventType.Holiday,
  })
  @IsEnum(CalendarEventType)
  eventType: CalendarEventType;

  @ApiProperty({
    description: 'Event title',
    example: 'Eid al-Fitr Holiday',
  })
  @IsString()
  @MaxLength(255)
  title: string;

  @ApiPropertyOptional({
    description: 'Event title in Arabic',
    example: 'Holiday Eid al-Fitr',
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  titleAr?: string;

  @ApiPropertyOptional({
    description: 'Event description',
    example: 'Two-week holiday for Eid al-Fitr celebration',
  })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({
    description: 'Event start date',
    example: '2024-04-10',
  })
  @IsDateString()
  startDate: string;

  @ApiPropertyOptional({
    description: 'Event end date (optional for single-day events)',
    example: '2024-04-15',
  })
  @IsOptional()
  @IsDateString()
  endDate?: string;

  @ApiPropertyOptional({
    description: 'Whether this event is recurring',
    example: false,
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  isRecurring?: boolean = false;

  @ApiPropertyOptional({
    description: 'Recurring rule (WEEKLY, MONTHLY, etc.)',
    example: 'WEEKLY',
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  recurringRule?: string;

  @ApiPropertyOptional({
    description: 'Event color for calendar display',
    example: '#FF5733',
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  color?: string;
}
