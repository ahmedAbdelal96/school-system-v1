import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class CreateSubjectDto {
  @ApiProperty({
    description: 'School ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID()
  @IsNotEmpty()
  schoolId: string;

  @ApiProperty({
    description: 'Subject name (English)',
    example: 'Mathematics',
    maxLength: 100,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name: string;

  @ApiPropertyOptional({
    description: 'Subject name (Arabic)',
    example: 'الرياضيات',
    maxLength: 100,
  })
  @IsString()
  @IsOptional()
  @MaxLength(100)
  nameAr?: string;

  @ApiProperty({
    description: 'Unique subject code within school',
    example: 'MATH101',
    maxLength: 50,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  code: string;

  @ApiPropertyOptional({
    description: 'Subject description',
    example: 'Core mathematics curriculum covering algebra and geometry',
  })
  @IsString()
  @IsOptional()
  description?: string;
}
