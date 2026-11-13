import { PartialType } from '@nestjs/swagger';
import { CreateTimetableDto } from './create-timetable.dto';

/**
 * DTO for updating an existing timetable entry
 * All fields are optional
 */
export class UpdateTimetableDto extends PartialType(CreateTimetableDto) {}
