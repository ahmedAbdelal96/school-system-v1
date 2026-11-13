import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayMinSize, IsArray, IsInt, IsUUID, Min, ValidateNested } from 'class-validator';

export class GradeLevelOrderDto {
  @ApiProperty({ description: 'Grade level ID', example: '123e4567-e89b-12d3-a456-426614174000' })
  @IsUUID()
  id: string;

  @ApiProperty({ description: 'Desired order (1-based)', example: 1 })
  @IsInt()
  @Min(1)
  order: number;
}

export class ReorderGradeLevelsDto {
  @ApiProperty({
    description: 'School ID for the reorder operation',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID()
  schoolId: string;

  @ApiProperty({ type: [GradeLevelOrderDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => GradeLevelOrderDto)
  items: GradeLevelOrderDto[];
}
