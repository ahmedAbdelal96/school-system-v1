import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class TeacherNoteEntity {
  @ApiProperty({
    description: 'Note ID',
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
    description: 'Teacher ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  teacherId?: string;

  @ApiProperty({
    description: 'Note content',
    example:
      'Student shows excellent progress in mathematics but needs improvement in problem-solving speed.',
  })
  note: string;

  @ApiPropertyOptional({
    description: 'Whether the note is private (only visible to teachers)',
    example: true,
  })
  isPrivate?: boolean;

  @ApiPropertyOptional({
    description: 'Note date',
    example: '2024-11-17',
  })
  date?: Date;

  @ApiPropertyOptional({
    description: 'Creation timestamp',
    example: '2024-11-17T10:30:00Z',
  })
  createdAt?: Date;

  @ApiPropertyOptional({
    description: 'Last update timestamp',
    example: '2024-11-17T10:30:00Z',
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

  @ApiPropertyOptional({ description: 'Student code within the school' })
  studentCode?: string;

  @ApiPropertyOptional({
    description: 'Teacher name',
    example: 'Dr. Fatima Hassan',
  })
  teacherName?: string;

  @ApiPropertyOptional({
    description: 'Teacher name in Arabic',
    example: 'د. فاطمة حسن',
  })
  teacherNameAr?: string;

  @ApiPropertyOptional({
    description: 'Student class name',
    example: 'Grade 10A',
  })
  studentClassName?: string;

  constructor(partial?: Partial<TeacherNoteEntity>) {
    if (partial) {
      Object.assign(this, partial);
    }
  }
}

export class TeacherNotesListResponse {
  @ApiProperty({
    type: [TeacherNoteEntity],
    description: 'List of teacher notes',
  })
  data: TeacherNoteEntity[];

  @ApiProperty({
    description: 'Total number of notes',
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

export class TeacherNoteStatsEntity {
  @ApiProperty({
    description: 'Total notes count',
    example: 45,
  })
  totalNotes: number;

  @ApiProperty({
    description: 'Private notes count',
    example: 30,
  })
  privateNotes: number;

  @ApiProperty({
    description: 'Public notes count',
    example: 15,
  })
  publicNotes: number;

  @ApiProperty({
    description: 'Notes by teacher',
    example: [
      { teacherId: 'uuid1', teacherName: 'Dr. Ahmed', count: 12 },
      { teacherId: 'uuid2', teacherName: 'Ms. Sara', count: 8 },
    ],
  })
  notesByTeacher: Array<{
    teacherId: string;
    teacherName: string;
    count: number;
  }>;

  @ApiProperty({
    description: 'Recent notes',
    type: [TeacherNoteEntity],
  })
  recentNotes: TeacherNoteEntity[];

  @ApiProperty({
    description: 'Notes distribution by month',
    example: {
      '2024-11': 15,
      '2024-10': 20,
      '2024-09': 10,
    },
  })
  notesByMonth: Record<string, number>;
}
