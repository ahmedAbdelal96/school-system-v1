import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsUUID } from 'class-validator';
import { Transform } from 'class-transformer';
import { StudentStatus } from '@prisma/client';

export class CreateStudentDto {
  @ApiProperty({ description: 'Existing user ID' })
  @IsUUID('4')
  @Transform(({ value }) => value?.trim())
  userId: string;

  @ApiProperty({ description: 'School ID' })
  @IsUUID('4')
  @Transform(({ value }) => value?.trim())
  schoolId: string;

  @ApiProperty({ description: 'Grade level ID' })
  @IsUUID('4')
  @Transform(({ value }) => value?.trim())
  gradeLevelId: string;

  @ApiPropertyOptional({ description: 'Class ID' })
  @IsOptional()
  @IsUUID('4')
  @Transform(({ value }) => value?.trim())
  classId?: string;

  @ApiPropertyOptional({ enum: StudentStatus, default: StudentStatus.Active })
  @IsOptional()
  @IsEnum(StudentStatus)
  status?: StudentStatus;
}
