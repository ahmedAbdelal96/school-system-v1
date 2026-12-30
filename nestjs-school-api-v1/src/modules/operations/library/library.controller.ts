import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Query,
  Param,
  HttpCode,
  HttpStatus,
  ParseUUIDPipe,
  BadRequestException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
  ApiQuery,
} from '@nestjs/swagger';
import { Auth, CurrentUser } from '../../platform/auth/decorators';

// Services (CQRS: separate read/write)
import { LibraryService } from './services/library.service';
import { LibraryQueryService } from './services/library-query.service';
import { LibraryBorrowService } from './services/library-borrow.service';
import { LibraryStatisticsService } from './services/library-statistics.service';

// DTOs
import {
  CreateBookDto,
  UpdateBookDto,
  UpdateBookStatusDto,
  QueryBooksDto,
  BorrowBookDto,
  ReturnBookDto,
  RenewBookDto,
  QueryBorrowRecordsDto,
} from './dto';

// Entities
import {
  BookEntity,
  BorrowRecordEntity,
  PaginatedBooksResponse,
  PaginatedBorrowRecordsResponse,
  LibraryStatsEntity,
} from './entities';

@ApiTags('Library')
@Controller('library')
@ApiBearerAuth()
export class LibraryController {
  constructor(
    private readonly libraryService: LibraryService,
    private readonly queryService: LibraryQueryService,
    private readonly borrowService: LibraryBorrowService,
    private readonly statisticsService: LibraryStatisticsService,
  ) {}

  // ===============================
  // BOOK MANAGEMENT APIs
  // ===============================

  @Post('books')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Librarian'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'إضافة كتاب جديد',
    description: 'إضافة كتاب جديد لمكتبة المدرسة',
  })
  @ApiResponse({ status: HttpStatus.CREATED, type: BookEntity })
  async createBook(
    @Body() createDto: CreateBookDto,
    @CurrentUser('schoolId') schoolId: string,
  ): Promise<BookEntity> {
    return this.libraryService.createBook(createDto, schoolId);
  }

  @Post('books/bulk')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Librarian'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'إضافة كتب بالجملة',
    description: 'إضافة عدة كتب دفعة واحدة (الحد الأقصى 100)',
  })
  @ApiResponse({ status: HttpStatus.CREATED })
  async bulkCreateBooks(
    @Body() books: CreateBookDto[],
    @CurrentUser('schoolId') schoolId: string,
  ): Promise<{ created: number; skipped: number }> {
    return this.libraryService.bulkCreateBooks(books, schoolId);
  }

  @Get('books')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher', 'Student'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'البحث عن كتب',
    description: 'البحث والتصفية في كتب المكتبة مع pagination',
  })
  @ApiResponse({ status: HttpStatus.OK, type: PaginatedBooksResponse })
  async findBooks(
    @Query() query: QueryBooksDto,
    @CurrentUser('schoolId') schoolId: string,
  ): Promise<PaginatedBooksResponse> {
    return this.queryService.findBooks(query, schoolId);
  }

  @Get('books/:id')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher', 'Student'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'تفاصيل كتاب',
    description: 'عرض تفاصيل كتاب محدد مع سجل الاستعارة',
  })
  @ApiParam({ name: 'id', description: 'Book ID' })
  @ApiResponse({ status: HttpStatus.OK, type: BookEntity })
  async findBookById(
    @Param('id', ParseUUIDPipe) bookId: string,
    @CurrentUser('schoolId') schoolId: string,
  ): Promise<BookEntity> {
    return this.queryService.findBookById(bookId, schoolId, true);
  }

  @Put('books/:id')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Librarian'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'تعديل كتاب',
    description: 'تعديل بيانات كتاب موجود',
  })
  @ApiParam({ name: 'id', description: 'Book ID' })
  @ApiResponse({ status: HttpStatus.OK, type: BookEntity })
  async updateBook(
    @Param('id', ParseUUIDPipe) bookId: string,
    @Body() updateDto: UpdateBookDto,
    @CurrentUser('schoolId') schoolId: string,
  ): Promise<BookEntity> {
    return this.libraryService.updateBook(bookId, updateDto, schoolId);
  }

  @Put('books/:id/status')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Librarian'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'تغيير حالة كتاب',
    description: 'تغيير حالة توفر الكتاب (متاح/غير متاح)',
  })
  @ApiParam({ name: 'id', description: 'Book ID' })
  @ApiResponse({ status: HttpStatus.OK, type: BookEntity })
  async updateBookStatus(
    @Param('id', ParseUUIDPipe) bookId: string,
    @Body() statusDto: UpdateBookStatusDto,
    @CurrentUser('schoolId') schoolId: string,
  ): Promise<BookEntity> {
    return this.libraryService.updateBookStatus(bookId, statusDto, schoolId);
  }

  @Delete('books/:id')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Librarian'],
    requireSchoolAccess: true,
  })
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'حذف كتاب',
    description: 'حذف كتاب (يجب إرجاع جميع النسخ المستعارة أولاً)',
  })
  @ApiParam({ name: 'id', description: 'Book ID' })
  @ApiResponse({ status: HttpStatus.NO_CONTENT })
  async deleteBook(
    @Param('id', ParseUUIDPipe) bookId: string,
    @CurrentUser('schoolId') schoolId: string,
  ): Promise<void> {
    await this.libraryService.deleteBook(bookId, schoolId);
  }

  // ===============================
  // BORROWING APIs
  // ===============================

  @Post('borrow')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Librarian'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'استعارة كتاب',
    description: 'تسجيل استعارة كتاب لطالب (الحد الأقصى 5 كتب لكل طالب)',
  })
  @ApiResponse({ status: HttpStatus.CREATED, type: BorrowRecordEntity })
  async borrowBook(
    @Body() borrowDto: BorrowBookDto,
    @CurrentUser('schoolId') schoolId: string,
    @CurrentUser('id') userId: string,
    @CurrentUser('roleId') roleId: string,
  ): Promise<BorrowRecordEntity> {
    // If studentId not provided, use current user for Student role
    if (!borrowDto.studentId) {
      if (roleId === 'Student') {
        borrowDto.studentId = userId;
      } else {
        throw new BadRequestException('Student ID is required for non-student users');
      }
    }
    return this.borrowService.borrowBook(borrowDto, schoolId);
  }

  @Put('return/:recordId')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Librarian'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'إرجاع كتاب',
    description: 'تسجيل إرجاع كتاب مستعار',
  })
  @ApiParam({ name: 'recordId', description: 'Borrow Record ID' })
  @ApiResponse({ status: HttpStatus.OK, type: BorrowRecordEntity })
  async returnBook(
    @Param('recordId', ParseUUIDPipe) recordId: string,
    @Body() returnDto: ReturnBookDto,
    @CurrentUser('schoolId') schoolId: string,
  ): Promise<BorrowRecordEntity> {
    return this.borrowService.returnBook(recordId, returnDto, schoolId);
  }

  @Put('renew/:recordId')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Librarian'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'تجديد استعارة',
    description: 'تمديد فترة الاستعارة (الحد الأقصى 3 تجديدات، 30 يوم إضافية كحد أقصى)',
  })
  @ApiParam({ name: 'recordId', description: 'Borrow Record ID' })
  @ApiResponse({ status: HttpStatus.OK, type: BorrowRecordEntity })
  async renewBook(
    @Param('recordId', ParseUUIDPipe) recordId: string,
    @Body() renewDto: RenewBookDto,
    @CurrentUser('schoolId') schoolId: string,
  ): Promise<BorrowRecordEntity> {
    return this.borrowService.renewBook(recordId, renewDto, schoolId);
  }

  @Get('borrowings')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Librarian'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'سجلات الاستعارة',
    description: 'عرض جميع سجلات الاستعارة مع التصفية والـ pagination',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    type: PaginatedBorrowRecordsResponse,
  })
  async findBorrowRecords(
    @Query() query: QueryBorrowRecordsDto,
    @CurrentUser('schoolId') schoolId: string,
  ): Promise<PaginatedBorrowRecordsResponse> {
    return this.queryService.findBorrowRecords(query, schoolId);
  }

  // ===============================
  // STUDENT APIs
  // ===============================

  @Get('my-borrowings')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher', 'Student'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'استعاراتي',
    description: 'عرض الكتب المستعارة حالياً للطالب الحالي',
  })
  @ApiResponse({ status: HttpStatus.OK, type: [BorrowRecordEntity] })
  async getMyBorrowings(
    @CurrentUser('schoolId') schoolId: string,
    @CurrentUser('id') userId: string,
  ): Promise<BorrowRecordEntity[]> {
    return this.queryService.getStudentBorrowings(userId, schoolId);
  }

  // ===============================
  // PARENT / ADMIN APIs
  // ===============================

  @Get('student/:studentId/borrowings')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Parent'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'استعارات طالب',
    description: 'عرض الكتب المستعارة لطالب محدد (للأهل والإدارة)',
  })
  @ApiParam({ name: 'studentId', description: 'Student ID' })
  @ApiResponse({ status: HttpStatus.OK, type: [BorrowRecordEntity] })
  async getStudentBorrowings(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @CurrentUser('schoolId') schoolId: string,
  ): Promise<BorrowRecordEntity[]> {
    return this.queryService.getStudentBorrowings(studentId, schoolId);
  }

  // ===============================
  // ADMIN / STATISTICS APIs
  // ===============================

  @Get('stats')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Librarian'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'إحصائيات المكتبة',
    description: 'إحصائيات شاملة عن المكتبة (كتب، استعارات، متأخرات)',
  })
  @ApiResponse({ status: HttpStatus.OK, type: LibraryStatsEntity })
  async getLibraryStats(@CurrentUser('schoolId') schoolId: string): Promise<LibraryStatsEntity> {
    return this.statisticsService.getLibraryStats(schoolId);
  }

  @Get('overdue')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Librarian'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'الكتب المتأخرة',
    description: 'عرض قائمة الكتب التي تجاوزت موعد الإرجاع المتوقع (يحسب من expectedReturnDate)',
  })
  @ApiResponse({ status: HttpStatus.OK, type: [BorrowRecordEntity] })
  async getOverdueBooks(@CurrentUser('schoolId') schoolId: string): Promise<BorrowRecordEntity[]> {
    return this.queryService.getOverdueBooks(schoolId);
  }

  @Get('top-books')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Librarian'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'أكثر الكتب استعارة',
    description: 'ترتيب الكتب حسب عدد مرات الاستعارة',
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    description: 'عدد الكتب (افتراضي 10)',
  })
  @ApiResponse({ status: HttpStatus.OK })
  async getTopBorrowedBooks(
    @CurrentUser('schoolId') schoolId: string,
    @Query('limit') limit?: number,
  ) {
    return this.statisticsService.getTopBorrowedBooks(schoolId, limit ? Number(limit) : 10);
  }

  @Get('monthly-trend')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Librarian'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'اتجاه الاستعارة الشهري',
    description: 'عدد الاستعارات لكل شهر في سنة محددة',
  })
  @ApiQuery({
    name: 'year',
    required: false,
    description: 'السنة (افتراضي السنة الحالية)',
  })
  @ApiResponse({ status: HttpStatus.OK })
  async getMonthlyBorrowTrend(
    @CurrentUser('schoolId') schoolId: string,
    @Query('year') year?: number,
  ) {
    return this.statisticsService.getMonthlyBorrowTrend(schoolId, year ? Number(year) : undefined);
  }

  @Post('sync-overdue')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Librarian'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'مزامنة حالة التأخير',
    description: 'تحديث حالة السجلات المتأخرة من borrowed إلى overdue (يمكن ربطه بـ Cron Job)',
  })
  @ApiResponse({ status: HttpStatus.OK })
  async syncOverdueRecords(
    @CurrentUser('schoolId') schoolId: string,
  ): Promise<{ updated: number }> {
    return this.borrowService.syncOverdueRecords(schoolId);
  }
}
