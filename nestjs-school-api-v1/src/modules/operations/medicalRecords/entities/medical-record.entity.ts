import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class MedicalRecordEntity {
  @ApiProperty({
    description: 'معرف السجل الطبي',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  id: string;

  @ApiProperty({
    description: 'معرف الطالب',
    example: '456e7890-e89b-12d3-a456-426614174001',
  })
  studentId: string;

  @ApiProperty({
    description: 'معرف المدرسة',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  schoolId: string;

  @ApiProperty({
    description: 'التشخيص الطبي',
    example: 'Common Cold',
  })
  diagnosis: string;

  @ApiPropertyOptional({
    description: 'العلاج المقترح',
    example: 'Rest and hydration, take acetaminophen for fever',
  })
  treatment?: string;

  @ApiPropertyOptional({
    description: 'اسم الطبيب المعالج',
    example: 'Dr. Sarah Ahmed',
  })
  doctorName?: string;

  @ApiPropertyOptional({
    description: 'اسم الطبيب بالعربية',
    example: 'د. سارة أحمد',
  })
  doctorNameAr?: string;

  @ApiProperty({
    description: 'تاريخ الزيارة الطبية',
    example: '2025-11-22T00:00:00Z',
  })
  date: Date;

  @ApiProperty({
    description: 'تاريخ الإنشاء',
    example: '2025-11-22T10:00:00Z',
  })
  createdAt: Date;

  @ApiProperty({
    description: 'تاريخ آخر تحديث',
    example: '2025-11-22T10:00:00Z',
  })
  updatedAt: Date;

  @ApiPropertyOptional({
    description: 'معلومات الطالب',
  })
  student?: {
    id: string;
    fullName: string;
    nameAr?: string;
    avatar?: string;
    gradeLevel?: {
      name: string;
      nameAr?: string;
    };
    class?: {
      name: string;
      nameAr?: string;
    };
  };
}

export class PaginatedMedicalRecordsResponse {
  @ApiProperty({
    type: [MedicalRecordEntity],
    description: 'قائمة السجلات الطبية',
  })
  data: MedicalRecordEntity[];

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

export class MedicalStatsEntity {
  @ApiProperty({
    description: 'إجمالي عدد السجلات الطبية',
    example: 245,
  })
  totalRecords: number;

  @ApiProperty({
    description: 'عدد الطلاب الذين لديهم سجلات طبية',
    example: 89,
  })
  studentsWithRecords: number;

  @ApiProperty({
    description: 'عدد السجلات هذا الشهر',
    example: 23,
  })
  recordsThisMonth: number;

  @ApiProperty({
    description: 'أكثر الأمراض شيوعاً',
    example: [
      { diagnosis: 'Common Cold', count: 45 },
      { diagnosis: 'Headache', count: 32 },
      { diagnosis: 'Stomach Pain', count: 28 },
    ],
  })
  commonDiagnoses: Array<{
    diagnosis: string;
    count: number;
  }>;

  @ApiProperty({
    description: 'عدد حالات الطوارئ؛ null يعني أن البيانات غير متاحة',
    nullable: true,
  })
  emergencyCases: number | null;
}

export class StudentMedicalSummaryEntity {
  @ApiProperty({
    description: 'معرف الطالب',
    example: '456e7890-e89b-12d3-a456-426614174001',
  })
  studentId: string;

  @ApiProperty({
    description: 'اسم الطالب',
    example: 'أحمد محمد علي',
  })
  studentName: string;

  @ApiProperty({
    description: 'عدد السجلات الطبية',
    example: 8,
  })
  totalRecords: number;

  @ApiPropertyOptional({
    description: 'آخر زيارة طبية',
    example: '2025-11-15T00:00:00Z',
  })
  lastVisitDate?: Date;

  @ApiProperty({
    description: 'الأمراض المزمنة المؤكدة؛ null يعني أن البيانات غير متاحة',
    nullable: true,
    example: ['Asthma', 'Allergies'],
  })
  chronicConditions: string[] | null;

  @ApiProperty({
    description: 'الأدوية الحالية المؤكدة؛ null يعني أن البيانات غير متاحة',
    nullable: true,
    example: ['Ventolin inhaler'],
  })
  currentMedications: string[] | null;

  @ApiProperty({
    description: 'معلومات الطوارئ؛ null يعني أن البيانات غير متاحة',
    nullable: true,
  })
  emergencyInfo: {
    bloodType?: string;
    allergies?: string[];
    emergencyContact?: {
      name: string;
      phone: string;
      relation: string;
    };
  } | null;
}
