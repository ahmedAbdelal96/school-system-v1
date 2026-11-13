import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsUUID } from 'class-validator';

export class UpdateClassSubjectDto {
  @ApiProperty({
    description: 'Teacher ID (User ID with TEACHER role)',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID()
  @IsNotEmpty()
  teacherId: string;
}
