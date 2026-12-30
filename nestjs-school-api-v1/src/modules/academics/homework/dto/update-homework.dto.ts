import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  IsUUID,
  IsDateString,
  IsNumber,
  Min,
  MaxLength,
  IsUrl,
} from 'class-validator';

export class UpdateHomeworkDto {
  @ApiPropertyOptional({ description: 'Homework title' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  title?: string;

  @ApiPropertyOptional({ description: 'Homework title in Arabic' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  titleAr?: string | null;

  @ApiPropertyOptional({ description: 'Homework description/instructions' })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  description?: string;

  @ApiPropertyOptional({ description: 'Attachment URL (file, document, etc.)' })
  @IsOptional()
  @IsString()
  @IsUrl()
  attachmentUrl?: string | null;

  @ApiPropertyOptional({ description: 'Due date (ISO 8601 format)' })
  @IsOptional()
  @IsDateString()
  dueDate?: string;

  @ApiPropertyOptional({ description: 'Total marks for the homework' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  totalMarks?: number | null;

  @ApiPropertyOptional({ description: 'Term ID (الترم) — assessment link' })
  @IsOptional()
  @IsUUID()
  termId?: string | null;

  @ApiPropertyOptional({ description: 'Teaching assignment ID (إسناد التدريس)' })
  @IsOptional()
  @IsUUID()
  classSubjectId?: string | null;

  @ApiPropertyOptional({ description: 'Assessment policy component ID' })
  @IsOptional()
  @IsUUID()
  componentId?: string | null;
}
