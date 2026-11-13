import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class BookEntity {
  @ApiProperty({
    description: 'معرف الكتاب الفريد',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  id: string;

  @ApiProperty({
    description: 'معرف المدرسة',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  schoolId: string;

  @ApiProperty({
    description: 'عنوان الكتاب',
    example: "Harry Potter and the Philosopher's Stone",
  })
  title: string;

  @ApiPropertyOptional({
    description: 'عنوان الكتاب بالعربية',
    example: 'هاري بوتر وحجر الفيلسوف',
  })
  titleAr?: string;

  @ApiPropertyOptional({
    description: 'اسم المؤلف',
    example: 'J.K. Rowling',
  })
  author?: string;

  @ApiPropertyOptional({
    description: 'اسم المؤلف بالعربية',
    example: 'جي كي رولينغ',
  })
  authorAr?: string;

  @ApiProperty({
    description: 'رقم ISBN',
    example: '978-0-7475-3269-9',
  })
  isbn: string;

  @ApiProperty({
    description: 'حالة توفر الكتاب',
    example: true,
  })
  available: boolean;

  @ApiProperty({ description: 'تاريخ الإنشاء' })
  createdAt: Date;

  @ApiProperty({ description: 'تاريخ آخر تحديث' })
  updatedAt: Date;

  @ApiPropertyOptional({
    type: 'array',
    description: 'سجلات الاستعارة',
  })
  borrowRecords?: BorrowRecordEntity[];

  @ApiPropertyOptional({
    description: 'عدد مرات الاستعارة',
    example: 25,
  })
  borrowCount?: number;

  @ApiPropertyOptional({
    description: 'حالة الكتاب الحالية',
    example: 'available',
    enum: ['available', 'borrowed'],
  })
  currentStatus?: string;
}

export class BorrowRecordEntity {
  @ApiProperty({ description: 'معرف سجل الاستعارة' })
  id: string;

  @ApiProperty({ description: 'معرف الطالب' })
  studentId: string;

  @ApiProperty({ description: 'معرف المدرسة' })
  schoolId: string;

  @ApiProperty({ description: 'معرف الكتاب' })
  bookId: string;

  @ApiProperty({ description: 'تاريخ الاستعارة' })
  borrowDate: Date;

  @ApiPropertyOptional({ description: 'تاريخ الإرجاع المتوقع' })
  expectedReturnDate?: Date;

  @ApiPropertyOptional({ description: 'تاريخ الإرجاع الفعلي' })
  returnDate?: Date;

  @ApiProperty({
    description: 'عدد مرات التجديد',
    example: 0,
  })
  renewCount: number;

  @ApiProperty({
    description: 'حالة الاستعارة',
    example: 'borrowed',
    enum: ['borrowed', 'returned', 'overdue'],
  })
  status: string;

  @ApiProperty({ description: 'تاريخ الإنشاء' })
  createdAt: Date;

  @ApiProperty({ description: 'تاريخ آخر تحديث' })
  updatedAt: Date;

  @ApiPropertyOptional({ description: 'معلومات الكتاب' })
  book?: {
    id: string;
    title: string;
    titleAr?: string;
    author?: string;
    authorAr?: string;
    isbn: string;
  };

  @ApiPropertyOptional({ description: 'معلومات الطالب' })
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

  @ApiPropertyOptional({
    description: 'عدد أيام التأخير',
    example: 3,
  })
  daysOverdue?: number;

  @ApiPropertyOptional({
    description: 'مبلغ الغرامة المستحق',
    example: 3.0,
  })
  fineAmount?: number;
}

export class PaginatedBooksResponse {
  @ApiProperty({ type: [BookEntity], description: 'قائمة الكتب' })
  data: BookEntity[];

  @ApiProperty({ description: 'الصفحة الحالية', example: 1 })
  page: number;

  @ApiProperty({ description: 'عدد العناصر في الصفحة', example: 10 })
  limit: number;

  @ApiProperty({ description: 'إجمالي عدد الصفحات', example: 5 })
  totalPages: number;

  @ApiProperty({ description: 'إجمالي عدد العناصر', example: 50 })
  totalItems: number;
}

export class PaginatedBorrowRecordsResponse {
  @ApiProperty({
    type: [BorrowRecordEntity],
    description: 'سجلات الاستعارة',
  })
  data: BorrowRecordEntity[];

  @ApiProperty({ description: 'الصفحة الحالية', example: 1 })
  page: number;

  @ApiProperty({ description: 'عدد العناصر في الصفحة', example: 10 })
  limit: number;

  @ApiProperty({ description: 'إجمالي عدد الصفحات', example: 5 })
  totalPages: number;

  @ApiProperty({ description: 'إجمالي عدد العناصر', example: 50 })
  totalItems: number;
}

export class LibraryStatsEntity {
  @ApiProperty({ description: 'إجمالي عدد الكتب', example: 1250 })
  totalBooks: number;

  @ApiProperty({ description: 'عدد الكتب المتاحة', example: 1100 })
  availableBooks: number;

  @ApiProperty({ description: 'عدد الكتب المستعارة حالياً', example: 120 })
  borrowedBooks: number;

  @ApiProperty({ description: 'عدد الكتب المتأخرة', example: 15 })
  overdueBooks: number;

  @ApiProperty({ description: 'إجمالي الاستعارات النشطة', example: 135 })
  activeBorrowings: number;

  @ApiProperty({
    description: 'إجمالي الاستعارات منذ البداية',
    example: 5000,
  })
  totalBorrowsAllTime: number;

  @ApiProperty({
    description: 'نسبة الاستعارة (الكتب المستعارة / إجمالي الكتب)',
    example: 9.6,
  })
  borrowRate: number;

  @ApiProperty({
    description: 'الحد الأقصى للاستعارة لكل طالب',
    example: 5,
  })
  maxBorrowsPerStudent: number;
}
