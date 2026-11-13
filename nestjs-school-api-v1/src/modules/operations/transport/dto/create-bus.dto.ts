import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsOptional, IsNumber, IsUUID, Min, IsIn } from 'class-validator';

export class CreateBusDto {
  @ApiProperty({
    description: 'رقم الحافلة (فريد لكل مدرسة)',
    example: 'B-001',
  })
  @IsString()
  busNumber: string;

  @ApiPropertyOptional({
    description: 'معرف السائق',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsOptional()
  @IsUUID()
  busDriverId?: string;

  @ApiPropertyOptional({
    description: 'السعة الاستيعابية للحافلة',
    example: 45,
    minimum: 1,
  })
  @IsOptional()
  @IsNumber()
  @Min(1)
  capacity?: number;

  @ApiPropertyOptional({
    description: 'حالة الحافلة',
    example: 'Active',
    enum: ['Active', 'Inactive', 'Maintenance'],
  })
  @IsOptional()
  @IsIn(['Active', 'Inactive', 'Maintenance'])
  status?: string;

  @ApiPropertyOptional({ description: 'رقم اللوحة', example: 'ABC-1234' })
  @IsOptional()
  @IsString()
  plateNumber?: string;

  @ApiPropertyOptional({ description: 'موديل الحافلة', example: 'Mercedes Sprinter' })
  @IsOptional()
  @IsString()
  model?: string;

  @ApiPropertyOptional({ description: 'سنة الصنع', example: 2022 })
  @IsOptional()
  @IsNumber()
  year?: number;
}

export class UpdateBusDto {
  @ApiPropertyOptional({ description: 'رقم الحافلة', example: 'B-001' })
  @IsOptional()
  @IsString()
  busNumber?: string;

  @ApiPropertyOptional({ description: 'معرف السائق' })
  @IsOptional()
  @IsUUID()
  busDriverId?: string | null;

  @ApiPropertyOptional({ description: 'السعة الاستيعابية', example: 45 })
  @IsOptional()
  @IsNumber()
  @Min(1)
  capacity?: number;

  @ApiPropertyOptional({ enum: ['Active', 'Inactive', 'Maintenance'] })
  @IsOptional()
  @IsIn(['Active', 'Inactive', 'Maintenance'])
  status?: string;

  @ApiPropertyOptional({ description: 'رقم اللوحة' })
  @IsOptional()
  @IsString()
  plateNumber?: string | null;

  @ApiPropertyOptional({ description: 'موديل الحافلة' })
  @IsOptional()
  @IsString()
  model?: string | null;

  @ApiPropertyOptional({ description: 'سنة الصنع' })
  @IsOptional()
  @IsNumber()
  year?: number | null;
}

export class AssignDriverDto {
  @ApiProperty({ description: 'معرف السائق' })
  @IsUUID()
  driverId: string;
}

// ===== SUPERVISOR DTOs =====

export class AddSupervisorDto {
  @ApiProperty({ description: 'معرف المستخدم (المشرف/الداده)' })
  @IsUUID()
  supervisorId: string;

  @ApiPropertyOptional({
    description: 'الدور',
    example: 'Supervisor',
    enum: ['Supervisor', 'Assistant'],
  })
  @IsOptional()
  @IsIn(['Supervisor', 'Assistant'])
  role?: string;

  @ApiPropertyOptional({ description: 'رقم الهاتف' })
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiPropertyOptional({ description: 'رقم الطوارئ' })
  @IsOptional()
  @IsString()
  emergencyPhone?: string;
}

// ===== BUS ATTENDANCE DTOs =====

export class BusCheckInDto {
  @ApiProperty({ description: 'معرف الطالب' })
  @IsUUID()
  studentId: string;

  @ApiPropertyOptional({ description: 'معرف خط السير' })
  @IsOptional()
  @IsUUID()
  routeId?: string;

  @ApiPropertyOptional({ enum: ['NFC', 'QR', 'Manual', 'Biometric'], default: 'Manual' })
  @IsOptional()
  @IsIn(['NFC', 'QR', 'Manual', 'Biometric'])
  method?: 'NFC' | 'QR' | 'Manual' | 'Biometric';

  @ApiPropertyOptional({ description: 'معرف الجهاز' })
  @IsOptional()
  @IsUUID()
  deviceId?: string;
}

export class BulkBusCheckInDto {
  @ApiProperty({ type: [String], description: 'قائمة معرفات الطلاب' })
  @IsUUID('4', { each: true })
  studentIds: string[];

  @ApiPropertyOptional({ description: 'معرف خط السير' })
  @IsOptional()
  @IsUUID()
  routeId?: string;

  @ApiPropertyOptional({ enum: ['NFC', 'QR', 'Manual', 'Biometric'] })
  @IsOptional()
  @IsIn(['NFC', 'QR', 'Manual', 'Biometric'])
  method?: 'NFC' | 'QR' | 'Manual' | 'Biometric';

  @ApiPropertyOptional({ description: 'معرف الجهاز' })
  @IsOptional()
  @IsUUID()
  deviceId?: string;
}
