import { BadRequestException, Body, Controller, Get, Param, Post, Put, Query, UploadedFile, UseInterceptors } from '@nestjs/common';
import { UploadsService } from '../../../operations/uploads/uploads.service';
import { UploadFileInterceptor } from '../../../operations/uploads/upload-file.interceptor';
import { FileAccessLevel, FileCategory } from '../../../operations/uploads/dto/upload-file.dto';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Auth, CurrentSchool, CurrentUser } from '../../../platform/auth/decorators';
import { AuthUserContext } from '../../../platform/auth/interface/auth-user-context.interface';
import {
  ConfirmAudiencePaymentIntentDto,
  CreateAudiencePaymentIntentDto,
  QueryFinanceAudienceListDto,
  QueryStudentLedgerDto,
} from '../../../operations/fees-finance/dto';
import { QueryMyComplaintsDto } from '../../../engagement/complaints/dto/complaint.dto';
import { QueryNotificationsDto } from '../../../engagement/notifications/dto';
import { SubmitHomeworkDto } from '../../../academics/homework/dto';
import { HomeworkSubmissionService } from '../../../academics/homework/services/homework-submission.service';
import { StudentSelfQueryDto, StudentSelfComplaintDto } from './dto/student-self-service.dto';
import { StudentSelfService } from './student-self.service';

@ApiTags('Student Self-Service')
@ApiBearerAuth()
@Controller('students/me')
@Auth({ roles: ['Student'], requireSchoolAccess: true })
export class StudentSelfController {
  constructor(
    private readonly service: StudentSelfService,
    private readonly homeworkSubmissionService: HomeworkSubmissionService,
    private readonly uploadsService: UploadsService,
  ) {}

  @Get()
  profile(@CurrentUser('sub') userId: string, @CurrentSchool() schoolId: string) {
    return this.single(this.service.getProfile(userId, schoolId));
  }

  @Get('academic-context')
  academicContext(
    @CurrentUser('sub') userId: string,
    @CurrentSchool() schoolId: string,
    @Query() query: StudentSelfQueryDto,
  ) {
    return this.single(
      this.service.getAcademicContextForUser(userId, schoolId, query.academicYearId),
    );
  }

  @Get('attendance')
  attendance(
    @CurrentUser('sub') userId: string,
    @CurrentSchool() schoolId: string,
    @Query() query: StudentSelfQueryDto,
  ) {
    return this.list(this.service.getAttendanceForUser(userId, schoolId, query));
  }

  @Get('grades')
  grades(
    @CurrentUser('sub') userId: string,
    @CurrentSchool() schoolId: string,
    @Query() query: StudentSelfQueryDto,
  ) {
    return this.list(this.service.getGradesForUser(userId, schoolId, query));
  }

  @Get('performance')
  performance(
    @CurrentUser('sub') userId: string,
    @CurrentSchool() schoolId: string,
    @Query() query: StudentSelfQueryDto,
  ) {
    return this.single(this.service.getPerformanceForUser(userId, schoolId, query));
  }

  @Get('timetable')
  timetable(@CurrentUser('sub') userId: string, @CurrentSchool() schoolId: string) {
    return this.single(this.service.getTimetableForUser(userId, schoolId));
  }

  @Get('exams')
  exams(
    @CurrentUser('sub') userId: string,
    @CurrentSchool() schoolId: string,
    @Query() query: StudentSelfQueryDto,
  ) {
    return this.list(this.service.getExamsForUser(userId, schoolId, query));
  }

  @Get('homework')
  homework(
    @CurrentUser('sub') userId: string,
    @CurrentSchool() schoolId: string,
    @Query() query: StudentSelfQueryDto,
  ) {
    return this.list(this.service.getHomeworkForUser(userId, schoolId, query));
  }

  @Post('homework/:homeworkId/attachments')
  @UseInterceptors(UploadFileInterceptor('file'))
  async uploadHomeworkAnswer(
    @Param('homeworkId') homeworkId: string,
    @UploadedFile() file: Express.Multer.File,
    @CurrentUser('sub') userId: string,
    @CurrentSchool() schoolId: string,
  ) {
    const homework = await this.service.getHomeworkDetailsForUser(userId, schoolId, homeworkId);
    if (homework.submission) throw new BadRequestException('Homework already submitted');
    if (!file) throw new BadRequestException('No file provided');
    const upload = await this.uploadsService.uploadFile(file, { category: FileCategory.Document, accessLevel: FileAccessLevel.Authorized, relatedEntity: 'homework', relatedEntityId: homeworkId, generateThumbnail: false, compress: false }, userId, schoolId);
    return { data: { id: upload.id, name: upload.originalName } };
  }

  @Post('homework/:homeworkId/submit')
  async submitHomework(
    @Param('homeworkId') homeworkId: string,
    @Body() dto: SubmitHomeworkDto,
    @CurrentUser('sub') userId: string,
    @CurrentSchool() schoolId: string,
  ) {
    await this.service.getHomeworkDetailsForUser(userId, schoolId, homeworkId);
    return this.single(this.homeworkSubmissionService.submit(homeworkId, dto, userId, schoolId));
  }

  @Get('homework/submissions/:submissionId')
  submission(
    @Param('submissionId') submissionId: string,
    @CurrentUser('sub') userId: string,
    @CurrentSchool() schoolId: string,
  ) {
    return this.single(
      this.homeworkSubmissionService.findOneForStudent(submissionId, userId, schoolId),
    );
  }

  @Get('homework/:homeworkId')
  homeworkDetails(
    @Param('homeworkId') homeworkId: string,
    @CurrentUser('sub') userId: string,
    @CurrentSchool() schoolId: string,
  ) {
    return this.single(this.service.getHomeworkDetailsForUser(userId, schoolId, homeworkId));
  }

  @Get('materials')
  materials(
    @CurrentUser('sub') userId: string,
    @CurrentSchool() schoolId: string,
    @Query() query: StudentSelfQueryDto,
  ) {
    return this.list(this.service.getMaterialsForUser(userId, schoolId, query));
  }

  @Get('activities')
  activities(
    @CurrentUser('sub') userId: string,
    @CurrentSchool() schoolId: string,
    @Query() query: StudentSelfQueryDto,
  ) {
    return this.list(this.service.getActivitiesForUser(userId, schoolId, query));
  }

  @Get('events')
  events(
    @CurrentUser('sub') userId: string,
    @CurrentSchool() schoolId: string,
    @Query() query: StudentSelfQueryDto,
  ) {
    return this.list(this.service.getEventsForUser(userId, schoolId, query));
  }

  @Get('finance')
  finance(@CurrentUser('sub') userId: string, @CurrentSchool() schoolId: string) {
    return this.single(this.service.getFinanceSummaryForUser(userId, schoolId));
  }

  @Get('finance/summary')
  summary(@CurrentUser('sub') userId: string, @CurrentSchool() schoolId: string) {
    return this.single(this.service.getFinanceSummaryForUser(userId, schoolId));
  }

  @Get('finance/invoices')
  invoices(
    @CurrentUser('sub') userId: string,
    @CurrentSchool() schoolId: string,
    @Query() query: QueryFinanceAudienceListDto,
  ) {
    return this.service.getFinanceInvoicesForUser(userId, schoolId, query);
  }

  @Get('finance/invoices/:invoiceId')
  invoiceDetails(
    @Param('invoiceId') invoiceId: string,
    @CurrentUser('sub') userId: string,
    @CurrentSchool() schoolId: string,
  ) {
    return this.single(this.service.getFinanceInvoiceDetailsForUser(userId, schoolId, invoiceId));
  }

  @Get('finance/installments')
  installments(
    @CurrentUser('sub') userId: string,
    @CurrentSchool() schoolId: string,
    @Query() query: QueryFinanceAudienceListDto,
  ) {
    return this.service.getFinanceInstallmentsForUser(userId, schoolId, query);
  }

  @Get('finance/payments')
  payments(
    @CurrentUser('sub') userId: string,
    @CurrentSchool() schoolId: string,
    @Query() query: QueryFinanceAudienceListDto,
  ) {
    return this.service.getFinancePaymentsForUser(userId, schoolId, query);
  }

  @Get('finance/ledger')
  ledger(
    @CurrentUser('sub') userId: string,
    @CurrentSchool() schoolId: string,
    @Query() query: QueryStudentLedgerDto,
  ) {
    return this.service.getFinanceLedgerForUser(userId, schoolId, query);
  }

  @Post('finance/payment-intents')
  createPaymentIntent(
    @Body() dto: CreateAudiencePaymentIntentDto,
    @CurrentUser('sub') userId: string,
    @CurrentSchool() schoolId: string,
  ) {
    return this.single(this.service.createPaymentIntentForUser(userId, schoolId, dto));
  }

  @Get('finance/payment-intents/:id')
  getPaymentIntent(
    @Param('id') id: string,
    @CurrentUser('sub') userId: string,
    @CurrentSchool() schoolId: string,
  ) {
    return this.single(this.service.getPaymentIntentForUser(userId, schoolId, id));
  }

  @Post('finance/payment-intents/:id/confirm')
  confirmPaymentIntent(
    @Param('id') id: string,
    @Body() dto: ConfirmAudiencePaymentIntentDto,
    @CurrentUser('sub') userId: string,
    @CurrentSchool() schoolId: string,
  ) {
    return this.single(this.service.confirmPaymentIntentForUser(userId, schoolId, id, dto));
  }

  @Get('wallet')
  wallet(
    @CurrentUser('sub') userId: string,
    @CurrentSchool() schoolId: string,
    @Query() query: StudentSelfQueryDto,
  ) {
    return this.single(this.service.getWalletForUser(userId, schoolId, query));
  }

  @Get('notifications')
  notifications(@CurrentUser('sub') userId: string, @Query() query: QueryNotificationsDto) {
    return this.service.getNotifications(userId, query);
  }

  @Put('notifications/:id/read')
  markNotificationRead(
    @Param('id') id: string,
    @CurrentUser('sub') userId: string,
    @CurrentSchool() schoolId: string,
  ) {
    return this.service.markNotificationRead(userId, schoolId, id);
  }

  @Put('notifications/read-all')
  markAllNotificationsRead(@CurrentUser('sub') userId: string, @CurrentSchool() schoolId: string) {
    return this.service.markAllNotificationsRead(userId, schoolId);
  }

  @Get('complaints/categories')
  @Auth({ roles: ['Student'], permissions: ['complaints:create'], requireSchoolAccess: true })
  complaintCategories(@CurrentSchool() schoolId: string) {
    return this.service.getComplaintCategories(schoolId);
  }

  @Post('complaints')
  @Auth({ roles: ['Student'], permissions: ['complaints:create'], requireSchoolAccess: true })
  createComplaint(
    @Body() dto: StudentSelfComplaintDto,
    @CurrentUser() user: AuthUserContext,
    @CurrentSchool() schoolId: string,
  ) {
    return this.service.createComplaintForUser(user.sub, schoolId, user, dto);
  }

  @Get('complaints')
  @Auth({ roles: ['Student'], permissions: ['complaints:view-own'], requireSchoolAccess: true })
  complaints(
    @CurrentUser('sub') userId: string,
    @CurrentSchool() schoolId: string,
    @Query() query: QueryMyComplaintsDto,
  ) {
    return this.service.listComplaints(userId, schoolId, query);
  }

  @Get('complaints/:id')
  @Auth({ roles: ['Student'], permissions: ['complaints:view-own'], requireSchoolAccess: true })
  complaint(
    @Param('id') id: string,
    @CurrentUser('sub') userId: string,
    @CurrentSchool() schoolId: string,
  ) {
    return this.service.getComplaint(id, userId, schoolId);
  }

  private async single<T>(value: Promise<T>) {
    return { data: await value };
  }
  private async list<T>(value: Promise<T>) {
    return await value;
  }
}
