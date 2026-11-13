import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsUUID } from 'class-validator';

export class AssignStudentToRouteDto {
  @ApiProperty({ description: 'معرف الطالب' })
  @IsUUID()
  studentId: string;

  @ApiProperty({ description: 'معرف خط السير' })
  @IsUUID()
  routeId: string;

  @ApiPropertyOptional({ description: 'نقطة الاستلام' })
  @IsOptional()
  @IsString()
  pickupPoint?: string;

  @ApiPropertyOptional({ description: 'نقطة الاستلام بالعربية' })
  @IsOptional()
  @IsString()
  pickupPointAr?: string;

  @ApiPropertyOptional({ description: 'وقت الاستلام', example: '07:30' })
  @IsOptional()
  @IsString()
  pickupTime?: string;

  @ApiPropertyOptional({ description: 'نقطة التوصيل' })
  @IsOptional()
  @IsString()
  dropoffPoint?: string;

  @ApiPropertyOptional({ description: 'نقطة التوصيل بالعربية' })
  @IsOptional()
  @IsString()
  dropoffPointAr?: string;

  @ApiPropertyOptional({ description: 'وقت التوصيل', example: '14:00' })
  @IsOptional()
  @IsString()
  dropoffTime?: string;
}

export class BulkAssignStudentsDto {
  @ApiProperty({ type: [AssignStudentToRouteDto], description: 'قائمة تخصيصات الطلاب' })
  assignments: AssignStudentToRouteDto[];
}

export class RemoveStudentFromRouteDto {
  @ApiProperty({ description: 'معرف الطالب' })
  @IsUUID()
  studentId: string;

  @ApiProperty({ description: 'معرف خط السير' })
  @IsUUID()
  routeId: string;
}
