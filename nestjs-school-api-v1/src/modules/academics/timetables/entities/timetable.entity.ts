import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class TimetableEntity {
  @ApiProperty() id: string;
  @ApiProperty() schoolId: string;
  @ApiPropertyOptional() academicYearId?: string | null;
  @ApiProperty() classId: string;
  @ApiProperty() subjectId: string;
  @ApiPropertyOptional() teacherId?: string | null;
  @ApiPropertyOptional() termId?: string | null;
  @ApiProperty() dayOfWeek: string;
  @ApiProperty() startTime: Date;
  @ApiProperty() endTime: Date;
  @ApiPropertyOptional() periodNumber?: number | null;
  @ApiPropertyOptional() location?: string | null;
  @ApiPropertyOptional() status?: string | null;
  @ApiPropertyOptional() originalTeacherId?: string | null;
  @ApiPropertyOptional() substitutionDate?: Date | null;
  @ApiPropertyOptional() substitutionReason?: string | null;
  @ApiProperty() createdAt: Date;
  @ApiProperty() updatedAt: Date;

  // Relation names (flattened for API response)
  @ApiPropertyOptional() schoolName?: string;
  @ApiPropertyOptional() className?: string;
  @ApiPropertyOptional() subjectName?: string;
  @ApiPropertyOptional() teacherName?: string;
  @ApiPropertyOptional() academicYearName?: string;
  @ApiPropertyOptional() termName?: string;

  constructor(partial: Partial<TimetableEntity>) {
    Object.assign(this, partial);
  }
}

export class PaginatedTimetablesResponse {
  @ApiProperty({ type: [TimetableEntity] })
  data: TimetableEntity[];

  @ApiProperty()
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
  };
}

export class ConflictCheckResponse {
  @ApiProperty() hasConflict: boolean;

  @ApiProperty()
  conflicts: Array<{
    type: 'teacher' | 'class' | 'room';
    message: string;
    conflictingTimetable: {
      id: string;
      className?: string;
      subjectName?: string;
      teacherName?: string;
      location?: string;
      startTime?: string;
      endTime?: string;
    };
  }>;
}

export class BulkCreateResponse {
  @ApiProperty() created: number;
  @ApiProperty() failed: number;
  @ApiProperty() total: number;
  @ApiPropertyOptional()
  errors?: Array<{ index: number; message: string }>;
}

export class FreeSlotResponse {
  @ApiProperty() startTime: string;
  @ApiProperty() endTime: string;
}
