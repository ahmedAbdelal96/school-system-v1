import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class AssignNfcTagDto {
  @ApiProperty({ description: 'Student ID' })
  @IsUUID()
  studentId!: string;
}
