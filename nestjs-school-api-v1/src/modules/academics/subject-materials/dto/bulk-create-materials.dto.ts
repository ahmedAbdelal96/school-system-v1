import { ApiProperty } from '@nestjs/swagger';
import { IsArray, ValidateNested, ArrayMaxSize, ArrayMinSize } from 'class-validator';
import { Type } from 'class-transformer';
import { CreateSubjectMaterialDto } from './create-subject-material.dto';

export class BulkCreateSubjectMaterialsDto {
  @ApiProperty({
    description: 'Array of materials to create (max 100)',
    type: [CreateSubjectMaterialDto],
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateSubjectMaterialDto)
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  materials: CreateSubjectMaterialDto[];
}
