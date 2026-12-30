import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  IsUUID,
  IsDateString,
  IsNumber,
  Min,
  MaxLength,
  IsUrl,
  IsNotEmpty,
} from 'class-validator';

export class CreateHomeworkDto {
  @ApiProperty({ description: 'Subject ID' })
  @IsUUID()
  @IsNotEmpty()
  subjectId: string;

  @ApiProperty({ description: 'Class ID' })
  @IsUUID()
  @IsNotEmpty()
  classId: string;

  @ApiProperty({ description: 'Homework title' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title: string;

  @ApiPropertyOptional({ description: 'Homework title in Arabic' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  titleAr?: string;

  @ApiProperty({ description: 'Homework description/instructions' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(5000)
  description: string;

  @ApiPropertyOptional({ description: 'Attachment URL (file, document, etc.)' })
  @IsOptional()
  @IsString()
  @IsUrl()
  attachmentUrl?: string;

  @ApiProperty({ description: 'Due date (ISO 8601 format)' })
  @IsDateString()
  @IsNotEmpty()
  dueDate: string;

  @ApiPropertyOptional({ description: 'Total marks for the homework' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  totalMarks?: number;

  @ApiPropertyOptional({ description: 'Term ID (الترم) — assessment link' })
  @IsOptional()
  @IsUUID()
  termId?: string | null;

  @ApiPropertyOptional({ description: 'Teaching assignment ID (إسناد التدريس)' })
  @IsOptional()
  @IsUUID()
  classSubjectId?: string | null;

  @ApiPropertyOptional({
    description:
      'Assessment policy component ID: graded submissions flow into this component grade (average percent)',
  })
  @IsOptional()
  @IsUUID()
  componentId?: string | null;
}

export class SubmitHomeworkDto {
  @ApiPropertyOptional({ description: 'Uploaded answer file ID' })
  @IsOptional()
  @IsUUID()
  submissionUploadId?: string;

  @ApiPropertyOptional({ description: 'Submission URL (file upload)' })
  @IsOptional()
  @IsString()
  @IsUrl()
  submissionUrl?: string;

  @ApiPropertyOptional({ description: 'Submitted text/answer' })
  @IsOptional()
  @IsString()
  @MaxLength(10000)
  submittedText?: string;
}

export class GradeSubmissionDto {
  @ApiProperty({ description: 'Marks obtained by the student' })
  @IsNumber()
  @Min(0)
  marksObtained: number;

  @ApiPropertyOptional({ description: 'Teacher feedback' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  feedback?: string;
}

export class BulkGradeSubmissionDto {
  @ApiProperty({ description: 'Submission ID' })
  @IsUUID()
  submissionId: string;

  @ApiProperty({ description: 'Marks obtained by the student' })
  @IsNumber()
  @Min(0)
  marksObtained: number;

  @ApiPropertyOptional({ description: 'Teacher feedback' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  feedback?: string;
}

export class BulkGradeDto {
  @ApiProperty({ type: [BulkGradeSubmissionDto], description: 'Array of submissions to grade' })
  submissions: BulkGradeSubmissionDto[];
}
