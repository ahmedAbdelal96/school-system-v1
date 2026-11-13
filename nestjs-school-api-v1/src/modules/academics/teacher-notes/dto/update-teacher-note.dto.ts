import { PartialType } from '@nestjs/swagger';
import { CreateTeacherNoteDto } from './create-teacher-note.dto';

export class UpdateTeacherNoteDto extends PartialType(CreateTeacherNoteDto) {}
