import { Type, Transform } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsInt,
  IsOptional,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  IsString,
} from 'class-validator';

export class StudentSelfQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 20;

  @IsOptional()
  @IsUUID()
  academicYearId?: string;

  @IsOptional()
  @IsUUID()
  termId?: string;

  @IsOptional()
  @IsUUID()
  subjectId?: string;

  @IsOptional()
  @IsDateString()
  dateFrom?: string;

  @IsOptional()
  @IsDateString()
  dateTo?: string;

  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  upcoming?: boolean;
}

export class StudentSelfComplaintDto {
  @IsUUID()
  categoryId: string;

  @IsString()
  @MinLength(3)
  @MaxLength(255)
  subject: string;

  @IsString()
  @MinLength(5)
  @MaxLength(10000)
  description: string;

  @IsOptional()
  @IsUUID('4', { each: true })
  attachmentIds?: string[];
}
