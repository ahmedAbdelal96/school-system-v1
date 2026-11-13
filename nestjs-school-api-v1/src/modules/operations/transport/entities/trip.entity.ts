import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class TripEntity {
  @ApiProperty({ description: 'معرف الرحلة الفريد' })
  id: string;

  @ApiProperty({ description: 'معرف المدرسة' })
  schoolId: string;

  @ApiProperty({ description: 'معرف المسار' })
  routeId: string;

  @ApiProperty({ description: 'معرف الحافلة' })
  busId: string;

  @ApiProperty({ description: 'معرف السائق' })
  driverId: string;

  @ApiProperty({ description: 'تاريخ الرحلة', example: '2023-10-25' })
  date: string;

  @ApiPropertyOptional({ description: 'وقت البدء' })
  startTime?: Date;

  @ApiPropertyOptional({ description: 'وقت الانتهاء' })
  endTime?: Date;

  @ApiProperty({
    description: 'حالة الرحلة',
    enum: ['SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'DELAYED'],
  })
  status: string;

  @ApiPropertyOptional({ description: 'الموقع الحالي (خط العرض)' })
  currentLat?: number;

  @ApiPropertyOptional({ description: 'الموقع الحالي (خط الطول)' })
  currentLng?: number;

  @ApiProperty({ description: 'تاريخ الإنشاء' })
  createdAt: Date;

  @ApiProperty({ description: 'تاريخ آخر تحديث' })
  updatedAt: Date;

  @ApiPropertyOptional({ description: 'معلومات المسار' })
  route?: any;

  @ApiPropertyOptional({ description: 'معلومات الحافلة' })
  bus?: any;

  @ApiPropertyOptional({ description: 'معلومات السائق' })
  driver?: any;
}
