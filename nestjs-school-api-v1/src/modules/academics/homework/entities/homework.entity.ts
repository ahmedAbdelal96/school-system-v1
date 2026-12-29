import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class HomeworkEntity {
  @ApiProperty({ description: 'Homework ID' })
  id: string;

  @ApiPropertyOptional({ description: 'School ID' })
  schoolId?: string | null;

  @ApiPropertyOptional({ description: 'Subject ID' })
  subjectId?: string | null;

  @ApiPropertyOptional({ description: 'Class ID' })
  classId?: string | null;

  @ApiPropertyOptional({ description: 'Teacher ID' })
  teacherId?: string | null;

  @ApiProperty({ description: 'Homework title' })
  title: string;

  @ApiPropertyOptional({ description: 'Homework title in Arabic' })
  titleAr?: string | null;

  @ApiProperty({ description: 'Homework description' })
  description: string;

  @ApiPropertyOptional({ description: 'Attachment URL' })
  attachmentUrl?: string | null;

  @ApiProperty({ description: 'Due date' })
  dueDate: Date;

  @ApiPropertyOptional({ description: 'Total marks' })
  totalMarks?: number | null;

  @ApiPropertyOptional({ description: 'Creation timestamp' })
  createdAt?: Date | null;

  @ApiPropertyOptional({ description: 'Last update timestamp' })
  updatedAt?: Date | null;

  @ApiPropertyOptional({ description: 'Deletion timestamp (soft delete)' })
  deletedAt?: Date | null;

  @ApiPropertyOptional({ description: 'Deleted by user ID' })
  deletedBy?: string | null;

  @ApiPropertyOptional({ description: 'Subject name' })
  subjectName?: string | null;

  @ApiPropertyOptional({ description: 'Subject name in Arabic' })
  subjectNameAr?: string | null;

  @ApiPropertyOptional({ description: 'Class name' })
  className?: string | null;

  @ApiPropertyOptional({ description: 'Class name in Arabic' })
  classNameAr?: string | null;

  @ApiPropertyOptional({ description: 'Teacher name' })
  teacherName?: string | null;

  @ApiPropertyOptional({ description: 'Teacher name in Arabic' })
  teacherNameAr?: string | null;

  @ApiPropertyOptional({ description: 'Number of submissions' })
  submissionCount?: number;

  @ApiPropertyOptional({ description: 'Number of graded submissions' })
  gradedCount?: number;

  @ApiPropertyOptional({ description: 'Is overdue' })
  isOverdue?: boolean;

  @ApiPropertyOptional({ description: 'Is deleted (soft delete)' })
  isDeleted?: boolean;

  constructor(partial?: Partial<HomeworkEntity>) {
    if (partial) {
      Object.assign(this, partial);
    }
  }
}

export class HomeworkSubmissionEntity {
  @ApiProperty({ description: 'Submission ID' })
  id: string;

  @ApiPropertyOptional({ description: 'School ID' })
  schoolId?: string | null;

  @ApiPropertyOptional({ description: 'Homework ID' })
  homeworkId?: string | null;

  @ApiPropertyOptional({ description: 'Student ID' })
  studentId?: string | null;

  @ApiPropertyOptional({ description: 'Submission URL' })
  submissionUrl?: string | null;

  @ApiPropertyOptional({ description: 'Submitted text' })
  submittedText?: string | null;

  @ApiProperty({ description: 'Submission timestamp' })
  submittedAt: Date;

  @ApiPropertyOptional({ description: 'Marks obtained' })
  marksObtained?: number | null;

  @ApiPropertyOptional({ description: 'Teacher feedback' })
  feedback?: string | null;

  @ApiPropertyOptional({ description: 'Graded by teacher ID' })
  gradedBy?: string | null;

  @ApiPropertyOptional({ description: 'Graded timestamp' })
  gradedAt?: Date | null;

  @ApiProperty({ description: 'Is late submission' })
  isLate: boolean;

  @ApiPropertyOptional({ description: 'Creation timestamp' })
  createdAt?: Date | null;

  @ApiPropertyOptional({ description: 'Last update timestamp' })
  updatedAt?: Date | null;

  @ApiPropertyOptional({ description: 'Student name' })
  studentName?: string;

  @ApiPropertyOptional({ description: 'Student name in Arabic' })
  studentNameAr?: string;

  @ApiPropertyOptional({ description: 'Student code within the school' })
  studentCode?: string;

  @ApiPropertyOptional({ description: 'Grader name' })
  graderName?: string;

  @ApiPropertyOptional({ description: 'Homework title' })
  homeworkTitle?: string;

  @ApiPropertyOptional({ description: 'Is graded' })
  isGraded?: boolean;

  constructor(partial?: Partial<HomeworkSubmissionEntity>) {
    if (partial) {
      Object.assign(this, partial);
      this.isGraded = this.marksObtained !== null && this.marksObtained !== undefined;
    }
  }
}

export class HomeworkStatsEntity {
  @ApiProperty({ description: 'Total homework assignments' })
  totalHomework: number;

  @ApiProperty({ description: 'Active homework (not due yet)' })
  activeHomework: number;

  @ApiProperty({ description: 'Overdue homework' })
  overdueHomework: number;

  @ApiProperty({ description: 'Completed homework' })
  completedHomework: number;

  @ApiProperty({ description: 'Total submissions' })
  totalSubmissions: number;

  @ApiProperty({ description: 'Graded submissions' })
  gradedSubmissions: number;

  @ApiProperty({ description: 'Pending grading' })
  pendingGrading: number;

  @ApiProperty({ description: 'Late submissions' })
  lateSubmissions: number;

  @ApiProperty({ description: 'Average completion rate (percentage)' })
  averageCompletionRate: number;

  @ApiPropertyOptional({ description: 'Upcoming deadlines' })
  upcomingDeadlines?: HomeworkEntity[];

  constructor(partial?: Partial<HomeworkStatsEntity>) {
    if (partial) {
      Object.assign(this, partial);
    }
  }
}

export class PaginatedHomeworkEntity {
  @ApiProperty({ type: [HomeworkEntity] })
  data: HomeworkEntity[];

  @ApiProperty()
  total: number;

  @ApiProperty()
  page: number;

  @ApiProperty()
  limit: number;

  @ApiProperty()
  totalPages: number;

  constructor(data: HomeworkEntity[], total: number, page: number, limit: number) {
    this.data = data;
    this.total = total;
    this.page = page;
    this.limit = limit;
    this.totalPages = Math.ceil(total / limit);
  }
}

export class PaginatedSubmissionEntity {
  @ApiProperty({ type: [HomeworkSubmissionEntity] })
  data: HomeworkSubmissionEntity[];

  @ApiProperty()
  total: number;

  @ApiProperty()
  page: number;

  @ApiProperty()
  limit: number;

  @ApiProperty()
  totalPages: number;

  constructor(data: HomeworkSubmissionEntity[], total: number, page: number, limit: number) {
    this.data = data;
    this.total = total;
    this.page = page;
    this.limit = limit;
    this.totalPages = Math.ceil(total / limit);
  }
}
