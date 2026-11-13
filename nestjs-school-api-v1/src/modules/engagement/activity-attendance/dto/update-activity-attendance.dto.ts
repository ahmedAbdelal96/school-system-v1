import { PartialType } from '@nestjs/swagger';
import { CreateActivityAttendanceDto } from './create-activity-attendance.dto';

export class UpdateActivityAttendanceDto extends PartialType(CreateActivityAttendanceDto) {}
