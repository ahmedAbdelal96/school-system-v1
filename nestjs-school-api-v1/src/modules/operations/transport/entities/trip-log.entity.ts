import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class TripLogEntity {
  @ApiProperty({ description: 'معرف السجل الفريد' })
  id: string;

  @ApiProperty({ description: 'معرف الرحلة' })
  tripId: string;

  @ApiProperty({ description: 'معرف الطالب' })
  studentId: string;

  @ApiProperty({ description: 'معرف المحطة' })
  stopId: string;

  @ApiProperty({ description: 'نوع الإجراء', enum: ['BOARDED', 'EXITED', 'ABSENT', 'NO_SHOW'] })
  action: string;

  @ApiProperty({ description: 'وقت الإجراء' })
  timestamp: Date;

  @ApiPropertyOptional({ description: 'خط العرض عند الإجراء' })
  lat?: number;

  @ApiPropertyOptional({ description: 'خط الطول عند الإجراء' })
  lng?: number;

  @ApiProperty({ description: 'هل تمت المزامنة؟' })
  synced: boolean;

  @ApiProperty({ description: 'تاريخ الإنشاء' })
  createdAt: Date;
}
