import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class BusEntity {
  @ApiProperty({ description: 'معرف الحافلة الفريد' })
  id: string;

  @ApiProperty({ description: 'معرف المدرسة' })
  schoolId: string;

  @ApiProperty({ description: 'رقم الحافلة', example: 'B-001' })
  busNumber: string;

  @ApiPropertyOptional({ description: 'معرف السائق' })
  busDriverId?: string;

  @ApiPropertyOptional({ description: 'السعة الاستيعابية', example: 45 })
  capacity?: number;

  @ApiPropertyOptional({ description: 'حالة الحافلة', enum: ['Active', 'Inactive', 'Maintenance'] })
  status?: string;

  @ApiPropertyOptional({ description: 'رقم اللوحة' })
  plateNumber?: string;

  @ApiPropertyOptional({ description: 'موديل الحافلة' })
  model?: string;

  @ApiPropertyOptional({ description: 'سنة الصنع' })
  year?: number;

  @ApiProperty({ description: 'تاريخ الإنشاء' })
  createdAt: Date;

  @ApiProperty({ description: 'تاريخ آخر تحديث' })
  updatedAt: Date;

  @ApiPropertyOptional({ description: 'معلومات السائق' })
  driver?: {
    id: string;
    fullName: string;
    nameAr?: string;
    phone?: string;
    avatar?: string;
  };

  @ApiPropertyOptional({ type: 'array', description: 'خطوط السير المخصصة' })
  routes?: any[];

  @ApiPropertyOptional({ type: 'array', description: 'المشرفين على الحافلة' })
  supervisors?: BusSupervisorEntity[];

  @ApiPropertyOptional({ description: 'عدد الخطوط المخصصة' })
  routesCount?: number;

  @ApiPropertyOptional({ description: 'عدد المشرفين' })
  supervisorsCount?: number;

  @ApiPropertyOptional({ description: 'إجمالي عدد الطلاب' })
  totalStudents?: number;
}

// ===== SUPERVISOR ENTITY =====
export class BusSupervisorEntity {
  @ApiProperty({ description: 'معرف التعيين' })
  id: string;

  @ApiPropertyOptional({ description: 'الدور', enum: ['Supervisor', 'Assistant'] })
  role?: string;

  @ApiPropertyOptional({ description: 'رقم الهاتف' })
  phone?: string;

  @ApiPropertyOptional({ description: 'معلومات المستخدم' })
  user?: {
    id: string;
    fullName: string;
    nameAr?: string;
    phone?: string;
  };
}

export class BusRouteEntity {
  @ApiProperty({ description: 'معرف الخط الفريد' })
  id: string;

  @ApiProperty({ description: 'معرف المدرسة' })
  schoolId: string;

  @ApiProperty({ description: 'اسم الخط', example: 'الخط الأحمر' })
  name: string;

  @ApiPropertyOptional({ description: 'اسم الخط بالعربية' })
  nameAr?: string;

  @ApiPropertyOptional({ description: 'معرف الحافلة المخصصة' })
  busId?: string;

  @ApiPropertyOptional({ description: 'وصف الخط' })
  description?: string;

  @ApiPropertyOptional({ description: 'وصف الخط بالعربية' })
  descriptionAr?: string;

  @ApiPropertyOptional({ description: 'نقطة البداية' })
  startPoint?: string;

  @ApiPropertyOptional({ description: 'نقطة البداية بالعربية' })
  startPointAr?: string;

  @ApiPropertyOptional({ description: 'نقطة النهاية' })
  endPoint?: string;

  @ApiPropertyOptional({ description: 'نقطة النهاية بالعربية' })
  endPointAr?: string;

  @ApiPropertyOptional({ description: 'الوقت التقديري بالدقائق' })
  estimatedTime?: number;

  @ApiPropertyOptional({ description: 'الحالة' })
  isActive?: boolean;

  @ApiProperty({ description: 'تاريخ الإنشاء' })
  createdAt: Date;

  @ApiProperty({ description: 'تاريخ آخر تحديث' })
  updatedAt: Date;

  @ApiPropertyOptional({ description: 'معلومات الحافلة' })
  bus?: any;

  @ApiPropertyOptional({ type: 'array', description: 'الطلاب المسجلين في الخط' })
  students?: StudentBusEntity[];

  @ApiPropertyOptional({ description: 'عدد الطلاب في الخط' })
  studentCount?: number;
}

export class StudentBusEntity {
  @ApiProperty({ description: 'معرف التخصيص الفريد' })
  id: string;

  @ApiProperty({ description: 'معرف الطالب' })
  studentId: string;

  @ApiProperty({ description: 'معرف خط السير' })
  busRouteId: string;

  @ApiPropertyOptional({ description: 'نقطة الاستلام' })
  pickupPoint?: string;

  @ApiPropertyOptional({ description: 'نقطة الاستلام بالعربية' })
  pickupPointAr?: string;

  @ApiPropertyOptional({ description: 'وقت الاستلام' })
  pickupTime?: string;

  @ApiPropertyOptional({ description: 'نقطة التوصيل' })
  dropoffPoint?: string;

  @ApiPropertyOptional({ description: 'نقطة التوصيل بالعربية' })
  dropoffPointAr?: string;

  @ApiPropertyOptional({ description: 'وقت التوصيل' })
  dropoffTime?: string;

  @ApiProperty({ description: 'تاريخ التخصيص' })
  createdAt: Date;

  @ApiProperty({ description: 'تاريخ آخر تحديث' })
  updatedAt: Date;

  @ApiPropertyOptional({ description: 'معلومات الطالب' })
  student?: {
    id: string;
    studentCode?: string;
    fullName?: string;
    nameAr?: string;
    avatar?: string;
    gradeLevel?: { name: string; nameAr?: string };
    class?: { name: string; nameAr?: string };
  };

  @ApiPropertyOptional({ description: 'معلومات خط السير' })
  busRoute?: any;
}

export class PaginatedBusesResponse {
  @ApiProperty({
    type: [BusEntity],
    description: 'قائمة الحافلات',
  })
  data: BusEntity[];

  @ApiProperty({
    description: 'الصفحة الحالية',
    example: 1,
  })
  page: number;

  @ApiProperty({
    description: 'عدد العناصر في الصفحة',
    example: 10,
  })
  limit: number;

  @ApiProperty({
    description: 'إجمالي عدد الصفحات',
    example: 5,
  })
  totalPages: number;

  @ApiProperty({
    description: 'إجمالي عدد العناصر',
    example: 50,
  })
  totalItems: number;
}

export class PaginatedRoutesResponse {
  @ApiProperty({
    type: [BusRouteEntity],
    description: 'قائمة خطوط السير',
  })
  data: BusRouteEntity[];

  @ApiProperty({
    description: 'الصفحة الحالية',
    example: 1,
  })
  page: number;

  @ApiProperty({
    description: 'عدد العناصر في الصفحة',
    example: 10,
  })
  limit: number;

  @ApiProperty({
    description: 'إجمالي عدد الصفحات',
    example: 5,
  })
  totalPages: number;

  @ApiProperty({
    description: 'إجمالي عدد العناصر',
    example: 50,
  })
  totalItems: number;
}
