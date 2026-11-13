import { OmitType, PartialType } from '@nestjs/swagger';
import { ArrayMaxSize, IsArray, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { CreateGradeDto } from './create-grade.dto';
import { UpdateGradeDto } from './update-grade.dto';

export class TeacherCreateGradeDto extends OmitType(CreateGradeDto, ['teacherId'] as const) {}

export class TeacherUpdateGradeDto extends PartialType(
  OmitType(UpdateGradeDto, ['teacherId'] as const),
) {}

export class TeacherBulkGradesDto {
  @IsArray()
  @ArrayMaxSize(1000, {
    message: 'Cannot create more than 1000 grades at once (DoS protection)',
  })
  @ValidateNested({ each: true })
  @Type(() => TeacherCreateGradeDto)
  grades: TeacherCreateGradeDto[];
}
